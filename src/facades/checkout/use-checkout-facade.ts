import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import {
  BLOCKING_QUOTE_ISSUES,
  CollectorFormSchema,
  EMPTY_COLLECTOR_FORM,
  PROVIDER_NETWORKS,
  QuoteSchema,
  toCreateOrderCollector,
  type CollectorFormOutput,
  type CollectorFormValues,
  type CreateOrderInput,
  type Network,
  type NftUpdatedEvent,
  type Order,
  type Quote,
  type Wallet,
} from '@/contracts';
import { announce } from '@/lib/announce';
import { compare } from '@/lib/eth';
import { api } from '@/services/api';
import { normalizeError, type AppError } from '@/services/http';
import { useCartFacade, type CartFacade } from '../cart/use-cart-facade';
import { useCreateOrder, type CreateOrderPhase } from '../orders/use-create-order';
import { useSessionUserId } from '../cart/use-cart-scope';
import { profileQueries } from '../profile/profile.queries';
import { useQuoteFacade, type QuoteFacade } from '../quote/use-quote-facade';
import { useRealtimeSubscription } from '../realtime/use-realtime-subscription';
import { useWalletConnection, type WalletConnectionFacade } from '../wallets/use-wallet-connection';
import { useWalletsFacade, type WalletsFacade } from '../wallets/use-wallets-facade';
import { confirmState, type CheckoutStep } from './can-confirm';
import { DRAFT_DEBOUNCE_MS, readCheckoutDraft, writeCheckoutDraft } from './checkout-draft';
import { diffQuotes, type QuoteChange } from './quote-diff';

export type OpenReviewResult = 'opened' | 'invalid-form' | 'no-wallet' | 'disconnected';

export interface CheckoutReview {
  /** Cotação da revisão (sempre nova, `purpose: 'review'`). */
  quote: Quote | null;
  /** Diferenças para a última cotação que o usuário viu e aceitou. */
  changes: QuoteChange[];
  acknowledged: boolean;
  /** "Aceitar novos valores". */
  acknowledge(): void;
  loading: boolean;
  /** Um evento mudou um item depois desta cotação. */
  isStale: boolean;
  isExpired: boolean;
  /** Tempo até a cotação vencer (atualizado a cada segundo). */
  expiresInMs: number | null;
  /** Esgotado ou estoque insuficiente: só voltando ao carrinho. */
  hasBlockingIssues: boolean;
  /** Aviso da última tentativa (cotação mudou na confirmação, falha ao cotar…). */
  notice: string | null;
  /** "Atualizar valores": nova cotação → novo diff → nova confirmação. */
  refresh(): Promise<void>;
  close(): void;
}

export interface CheckoutFacade {
  cart: CartFacade;
  /** Cotação do resumo da página (rede escolhida). */
  quote: QuoteFacade;
  wallets: WalletsFacade;
  connection: WalletConnectionFacade;
  form: UseFormReturn<CollectorFormValues, unknown, CollectorFormOutput>;
  selectedWalletId: string | null;
  selectedWallet: Wallet | null;
  selectWallet(id: string): void;
  network: Network;
  /** Redes aceitas pela carteira escolhida. */
  networks: readonly Network[];
  setNetwork(network: Network): void;
  /** A carteira escolhida está conectada na rede escolhida. */
  isConnected: boolean;
  /** Conecta a carteira escolhida (ou escolhe e conecta `walletId`, na rede dela). */
  connect(walletId?: string): Promise<boolean>;
  disconnect(): Promise<void>;
  /** Por que não abriu a revisão (carteira); o formulário mostra os próprios erros. */
  walletError: string | null;
  step: CheckoutStep;
  openReview(): Promise<OpenReviewResult>;
  review: CheckoutReview;
  canConfirm: boolean;
  blockReason: string | null;
  /** Cria o pedido com idempotência (mesmo corpo, mesma chave; retentativas em timeout). */
  confirm(): Promise<Order | null>;
  /** Envio em andamento: `verifying` após timeout; `failed` com retentativas esgotadas. */
  submission: {
    phase: CreateOrderPhase;
    /** "Tentar novamente": reenvia a mesma tentativa (nunca cria outra compra). */
    retry(): Promise<Order | null>;
  };
  /** Há tentativa salva sem resposta (ex.: refresh durante o envio). */
  hasPendingAttempt(): boolean;
  /** Ao abrir a página: reenvia a tentativa salva para recuperar o pedido. */
  resumeAttempt(): Promise<Order | null>;
}

interface ReviewState {
  quote: Quote | null;
  changes: QuoteChange[];
  acknowledged: boolean;
  loading: boolean;
  stale: boolean;
  notice: string | null;
}

const EMPTY_REVIEW: ReviewState = {
  quote: null,
  changes: [],
  acknowledged: false,
  loading: false,
  stale: false,
  notice: null,
};

export const CHECKOUT_MESSAGES = {
  noWallet: 'Selecione uma carteira para revisar o pedido.',
  disconnected: 'Conecte a carteira para revisar o pedido.',
  changed: 'Os valores do pedido mudaram. Confira antes de confirmar.',
  stale: 'Os valores mudaram. Atualize a revisão.',
  expired: 'A cotação expirou. Atualize os valores.',
  outdated: 'Os valores mudaram desde a revisão. Confira e confirme de novo.',
  quoteExpired:
    'A cotação venceu antes do envio. Confira os valores atualizados e confirme de novo.',
  unavailable: 'Alguns itens ficaram indisponíveis enquanto você revisava.',
  reviewFailed: 'Não foi possível calcular os valores. Tente atualizar.',
  submitFailed: 'Não foi possível enviar o pedido. Tente novamente.',
  verifying: 'Verificando seu pedido…',
  unconfirmed: 'Não conseguimos confirmar o envio. Tentar novamente não cria outra compra.',
} as const;

const TRANSIENT_SUBMIT = new Set(['TIMEOUT', 'NETWORK_ERROR']);

const QUOTE_CONFLICTS: Record<string, string> = {
  QUOTE_OUTDATED: CHECKOUT_MESSAGES.outdated,
  QUOTE_EXPIRED: CHECKOUT_MESSAGES.quoteExpired,
  AVAILABILITY_CONFLICT: CHECKOUT_MESSAGES.unavailable,
};

const hasBlocking = (quote: Quote | null) =>
  quote?.issues.some((issue) => BLOCKING_QUOTE_ISSUES.has(issue.code)) ?? false;

/** Evento posterior à cotação que muda preço ou deixa a edição sem estoque suficiente. */
function affectsQuote(quote: Quote, event: NftUpdatedEvent): boolean {
  if (Date.parse(event.occurredAt) <= Date.parse(quote.issuedAt)) return false;
  return quote.items.some((item) => {
    if (item.nftId !== event.resource.id) return false;
    if (compare(item.unitPrice, event.data.price) !== 0) return true;
    const edition = event.data.editions.find((entry) => entry.id === item.editionId);
    return edition !== undefined && edition.available < item.quantity;
  });
}

/**
 * Pagamento (SPEC-17): dados do colecionador, carteira e rede, conexão
 * simulada e revisão com revalidação. Nunca confirma com cotação
 * desatualizada, vencida ou com mudanças não aceitas.
 */
export function useCheckoutFacade(): CheckoutFacade {
  const userId = useSessionUserId();
  const [draft] = useState(() => (userId ? readCheckoutDraft(userId) : null));
  const form = useForm<CollectorFormValues, unknown, CollectorFormOutput>({
    resolver: zodResolver(CollectorFormSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: draft?.values ?? EMPTY_COLLECTOR_FORM,
  });

  // Carteira e rede: escolha do usuário (ou do rascunho); padrão = principal e a rede dela.
  const wallets = useWalletsFacade();
  const [walletChoice, setWalletChoice] = useState<string | null>(draft?.walletId ?? null);
  const [networkChoice, setNetworkChoice] = useState<Network | null>(draft?.network ?? null);
  const selectedWallet =
    wallets.list.find((wallet) => wallet.id === walletChoice) ?? wallets.list[0] ?? null;
  const networks = selectedWallet ? PROVIDER_NETWORKS[selectedWallet.provider] : [];
  const network =
    networkChoice && networks.includes(networkChoice)
      ? networkChoice
      : (selectedWallet?.network ?? 'ethereum');

  const cart = useCartFacade();
  const quote = useQuoteFacade({ network });
  const connection = useWalletConnection();
  const isConnected =
    connection.status === 'connected' &&
    selectedWallet !== null &&
    connection.walletId === selectedWallet.id &&
    connection.network === network;
  const [walletError, setWalletError] = useState<string | null>(null);

  // Pré-preenche com o perfil (sem rascunho). O que já foi digitado vence: o
  // perfil pode chegar depois de a pessoa começar a preencher.
  const profile = useQuery({
    ...profileQueries.detail(userId ?? 'visitante'),
    enabled: userId !== null,
  });
  const prefilled = useRef(draft !== null);
  useEffect(() => {
    if (prefilled.current || !profile.data) return;
    prefilled.current = true;
    const fromProfile: CollectorFormValues = {
      ...EMPTY_COLLECTOR_FORM,
      displayName: profile.data.displayName,
      username: profile.data.username,
      email: profile.data.email,
      ensName: (profile.data.ensName ?? '').replace(/\.eth$/i, ''),
    };
    const typed = form.getValues();
    const merged = Object.fromEntries(
      Object.entries(fromProfile).map(([key, value]) => {
        const current = typed[key as keyof CollectorFormValues];
        return [key, current ? current : value];
      }),
    ) as CollectorFormValues;
    form.reset(merged);
  }, [profile.data, form]);

  // Rascunho: salvo com debounce; gravado na hora ao sair da página (ex.: sessão expirou).
  const choices = useRef({ walletId: walletChoice, network: networkChoice });
  const scheduleDraft = useRef<() => void>(() => {});
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      writeCheckoutDraft(userId, { values: form.getValues(), ...choices.current });
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        save();
      }, DRAFT_DEBOUNCE_MS);
    };
    scheduleDraft.current = schedule;
    const unsubscribe = form.subscribe({ formState: { values: true }, callback: schedule });
    return () => {
      unsubscribe();
      if (timer) {
        clearTimeout(timer);
        save();
      }
    };
  }, [userId, form]);
  const firstChoices = useRef(true);
  useEffect(() => {
    choices.current = { walletId: walletChoice, network: networkChoice };
    if (firstChoices.current) {
      firstChoices.current = false;
      return;
    }
    scheduleDraft.current();
  }, [walletChoice, networkChoice]);

  // Revisão.
  const [step, setStep] = useState<CheckoutStep>('editing');
  const [review, setReview] = useState<ReviewState>(EMPTY_REVIEW);
  /** Última cotação que o usuário viu sem mudanças pendentes (base do diff). */
  const accepted = useRef<Quote | null>(null);
  const reviewRequest = useRef(0);

  const applyReviewQuote = (fresh: Quote, notice: string | null = null) => {
    const changes = diffQuotes(accepted.current, fresh);
    if (changes.length === 0) accepted.current = fresh;
    setReview({ ...EMPTY_REVIEW, quote: fresh, changes, notice });
    if (notice) announce(notice);
    else if (changes.length > 0) announce(CHECKOUT_MESSAGES.changed);
  };

  const fetchReview = async () => {
    const request = ++reviewRequest.current;
    setReview((state) => ({ ...state, loading: true, notice: null }));
    try {
      // Nunca do cache: a revisão revalida preço, estoque, cupom e taxa.
      const fresh = await api.quotes.create({ network, purpose: 'review' });
      if (request === reviewRequest.current) applyReviewQuote(fresh);
    } catch (cause) {
      if (request !== reviewRequest.current) return;
      const error = normalizeError(cause);
      setReview((state) => ({
        ...state,
        loading: false,
        notice: error.code === 'VALIDATION_ERROR' ? error.message : CHECKOUT_MESSAGES.reviewFailed,
      }));
    }
  };

  useRealtimeSubscription('nft.updated', (event) => {
    if (step === 'editing' || !review.quote || review.stale) return;
    if (!affectsQuote(review.quote, event)) return;
    setReview((state) => ({ ...state, stale: true }));
    announce(CHECKOUT_MESSAGES.stale);
  });

  // Validade da cotação: relógio de 1s enquanto a revisão está aberta.
  const [now, setNow] = useState(() => Date.now());
  const reviewing = step !== 'editing' && review.quote !== null;
  useEffect(() => {
    if (!reviewing) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [reviewing, review.quote]);
  const expiresInMs = review.quote ? Math.max(0, Date.parse(review.quote.expiresAt) - now) : null;
  const isExpired = expiresInMs !== null && expiresInMs <= 0;
  useEffect(() => {
    if (isExpired && step === 'reviewing') announce(CHECKOUT_MESSAGES.expired);
  }, [isExpired, step]);

  const openReview = async (): Promise<OpenReviewResult> => {
    let valid = false;
    await form.handleSubmit(() => {
      valid = true;
    })();
    if (!valid) return 'invalid-form';
    if (!selectedWallet) {
      setWalletError(CHECKOUT_MESSAGES.noWallet);
      return 'no-wallet';
    }
    if (!isConnected) {
      setWalletError(CHECKOUT_MESSAGES.disconnected);
      return 'disconnected';
    }
    setWalletError(null);
    accepted.current = quote.data ?? null;
    setReview(EMPTY_REVIEW);
    setStep('reviewing');
    await fetchReview();
    return 'opened';
  };

  const closeReview = () => {
    if (step === 'submitting') return;
    reviewRequest.current += 1;
    setStep('editing');
    setReview(EMPTY_REVIEW);
  };

  const hasBlockingIssues = hasBlocking(review.quote);
  const { canConfirm, blockReason } = confirmState({
    step,
    hasWallet: selectedWallet !== null,
    connected: isConnected,
    hasQuote: review.quote !== null && !review.loading,
    blocking: hasBlockingIssues,
    expired: isExpired,
    stale: review.stale,
    changes: review.changes.length,
    acknowledged: review.acknowledged,
  });

  // Confirmação (SPEC-18): a tentativa persistida garante a mesma chave para o
  // mesmo corpo; cliques repetidos recebem a mesma promise.
  const createOrder = useCreateOrder();
  const inFlight = useRef<Promise<Order | null> | null>(null);

  const handleConfirmError = async (error: AppError) => {
    const fresh = QuoteSchema.safeParse(error.details.quote);
    const conflict = QUOTE_CONFLICTS[error.code];
    if (TRANSIENT_SUBMIT.has(error.code)) {
      // Retentativas esgotadas: a revisão oferece "Tentar novamente" (mesma chave).
      setReview((state) => ({ ...state, notice: CHECKOUT_MESSAGES.unconfirmed }));
      announce(CHECKOUT_MESSAGES.unconfirmed);
    } else if (conflict && fresh.success) {
      applyReviewQuote(fresh.data, conflict);
    } else if (error.code === 'WALLET_DISCONNECTED') {
      await connection.disconnect();
      setReview((state) => ({ ...state, notice: error.message }));
      announce(error.message);
    } else {
      setReview((state) => ({ ...state, notice: error.message || CHECKOUT_MESSAGES.submitFailed }));
      announce(error.message || CHECKOUT_MESSAGES.submitFailed);
    }
    setStep('reviewing');
  };

  const track = (send: () => Promise<Order | null>): Promise<Order | null> => {
    if (inFlight.current) return inFlight.current;
    setStep('submitting');
    const run = send()
      .catch(async (cause: unknown) => {
        await handleConfirmError(normalizeError(cause));
        return null;
      })
      .finally(() => {
        inFlight.current = null;
      });
    inFlight.current = run;
    return run;
  };

  const confirm = (): Promise<Order | null> => {
    if (inFlight.current) return inFlight.current;
    const values = CollectorFormSchema.safeParse(form.getValues());
    if (!canConfirm || !review.quote || !selectedWallet || !userId || !values.success) {
      return Promise.resolve(null);
    }
    const payload: CreateOrderInput = {
      quoteId: review.quote.id,
      quoteHash: review.quote.hash,
      walletId: selectedWallet.id,
      network,
      ...toCreateOrderCollector(values.data),
    };
    return track(() => createOrder.submit(payload));
  };

  return {
    cart,
    quote,
    wallets,
    connection,
    form,
    selectedWalletId: selectedWallet?.id ?? null,
    selectedWallet,
    selectWallet(id) {
      const wallet = wallets.list.find((entry) => entry.id === id);
      setWalletChoice(id);
      setNetworkChoice(wallet?.network ?? null);
      setWalletError(null);
    },
    network,
    networks,
    setNetwork(next) {
      setNetworkChoice(next);
      setWalletError(null);
    },
    isConnected,
    async connect(walletId) {
      const other = walletId && walletId !== selectedWallet?.id;
      const wallet = other ? wallets.list.find((entry) => entry.id === walletId) : selectedWallet;
      if (!wallet) return false;
      if (other) {
        setWalletChoice(wallet.id);
        setNetworkChoice(wallet.network);
      }
      const connected = await connection.connect(wallet.id, other ? wallet.network : network);
      if (connected) setWalletError(null);
      return connected;
    },
    disconnect: () => connection.disconnect(),
    walletError,
    step,
    openReview,
    review: {
      quote: review.quote,
      changes: review.changes,
      acknowledged: review.acknowledged,
      acknowledge() {
        accepted.current = review.quote;
        setReview((state) => ({ ...state, acknowledged: true }));
      },
      loading: review.loading,
      isStale: review.stale,
      isExpired,
      expiresInMs,
      hasBlockingIssues,
      notice: review.notice,
      refresh: fetchReview,
      close: closeReview,
    },
    canConfirm,
    blockReason,
    confirm,
    submission: {
      phase: createOrder.phase,
      retry: () => track(() => createOrder.resume()),
    },
    hasPendingAttempt: createOrder.hasPendingAttempt,
    resumeAttempt: () =>
      createOrder.hasPendingAttempt() ? track(() => createOrder.resume()) : Promise.resolve(null),
  };
}
