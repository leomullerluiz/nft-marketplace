import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { EditionIdSchema, type Edition, type EditionId, type NftDetail } from '@/contracts';
import { announce } from '@/lib/announce';
import { notify } from '@/lib/notify';
import { normalizeError, type AppError } from '@/services/http';
import { cartKeys, quantityInCart, useAddToCart, useCartDetail, useCartScope } from '../cart';
import { toFacadeState, type Facade } from '../shared/view-state';
import {
  clampQuantity,
  maxQuantity as computeMax,
  pickEdition,
  unavailableReason as computeReason,
  type UnavailableReason,
} from './edition-rules';
import { nftKeys, nftQueries } from './nft.queries';

export interface NftDetailFacade extends Facade<NftDetail> {
  selectedEdition: Edition | undefined;
  /** Atualiza `?edicao` (replace) e volta a quantidade para 1. */
  selectEdition(id: EditionId): void;
  quantity: number;
  /** Sempre dentro de [1, maxQuantity]. */
  setQuantity(value: number): void;
  maxQuantity: number;
  inCartQuantity: number;
  canBuy: boolean;
  unavailableReason: UnavailableReason;
  /** Ação em andamento (botão com loading). */
  pendingAction: 'add' | 'buy' | null;
  addToCart(): Promise<boolean>;
  /** Adiciona e vai para o carrinho. */
  buyNow(): Promise<boolean>;
}

/** Mensagem de conflito de estoque com o disponível atual. */
function conflictMessage(error: AppError): string {
  if (error.code === 'EDITION_SOLD_OUT') return 'Esta edição acabou de esgotar.';
  const available = error.details.available;
  return typeof available === 'number'
    ? `Estoque mudou: você pode levar no máximo ${available} desta edição.`
    : error.message;
}

/**
 * Detalhe do NFT: edição na URL (link direto e refresh), quantidade limitada
 * pelo estoque, máximo por pedido e o que já está no carrinho; adicionar e
 * comprar com tratamento de conflito de estoque.
 */
export function useNftDetailFacade(nftId: string): NftDetailFacade {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const result = useQuery(nftQueries.detail(nftId));
  const facade = toFacadeState(result);
  const nft = result.data;

  const search = useSearch({ strict: false }) as { edicao?: unknown };
  const requested = EditionIdSchema.safeParse(search.edicao);
  const selectedEdition = nft
    ? pickEdition(nft.editions, requested.success ? requested.data : undefined)
    : undefined;

  const cartScope = useCartScope();
  const cart = useCartDetail();
  const inCartQuantity =
    nft && selectedEdition ? quantityInCart(cart, nft.id, selectedEdition.id) : 0;
  const max = computeMax(selectedEdition, inCartQuantity);
  const reason = computeReason(selectedEdition, inCartQuantity);

  // Quantidade escolhida por edição: trocar de edição volta para 1.
  const [choice, setChoice] = useState({ editionId: selectedEdition?.id, quantity: 1 });
  const chosen = choice.editionId === selectedEdition?.id ? choice.quantity : 1;
  const quantity = clampQuantity(chosen, max);

  // Estoque caiu abaixo do escolhido (evento ou refetch): avisa o ajuste.
  const previousMax = useRef(max);
  useEffect(() => {
    if (max < previousMax.current && chosen > max && max >= 1) {
      announce(`Quantidade ajustada para ${max}: é o máximo disponível agora.`);
    }
    previousMax.current = max;
  }, [max, chosen]);

  const addMutation = useAddToCart();
  const [pendingAction, setPendingAction] = useState<'add' | 'buy' | null>(null);

  const add = async (action: 'add' | 'buy'): Promise<boolean> => {
    if (!nft || !selectedEdition || reason) return false;
    setPendingAction(action);
    try {
      await addMutation.mutateAsync({
        nftId: nft.id,
        editionId: selectedEdition.id,
        quantity,
      });
      setChoice({ editionId: selectedEdition.id, quantity: 1 });
      if (action === 'add') {
        notify.success('Adicionado ao carrinho', {
          description: `${nft.name} · edição ${selectedEdition.label} · ${quantity} ${quantity === 1 ? 'unidade' : 'unidades'}`,
          action: { label: 'Ver carrinho', onClick: () => void navigate({ to: '/carrinho' }) },
        });
      }
      return true;
    } catch (cause) {
      const error = normalizeError(cause);
      if (error.is('AVAILABILITY_CONFLICT', 'EDITION_SOLD_OUT')) {
        notify.error(conflictMessage(error), { id: 'stock-conflict' });
        void queryClient.invalidateQueries({ queryKey: nftKeys.detail(nftId) });
        void queryClient.invalidateQueries({ queryKey: cartKeys.detail(cartScope) });
      } else {
        notify.error('Não foi possível adicionar ao carrinho.', { description: error.message });
      }
      return false;
    } finally {
      setPendingAction(null);
    }
  };

  return {
    ...facade,
    selectedEdition,
    selectEdition: (id) => {
      setChoice({ editionId: id, quantity: 1 });
      void navigate({
        to: '/nft/$nftId',
        params: { nftId },
        search: (prev) => ({ ...prev, edicao: id }),
        replace: true,
        resetScroll: false,
      });
    },
    quantity,
    setQuantity: (value) =>
      setChoice({ editionId: selectedEdition?.id, quantity: clampQuantity(value, max) }),
    maxQuantity: max,
    inCartQuantity,
    canBuy: reason === null,
    unavailableReason: reason,
    pendingAction,
    addToCart: () => add('add'),
    buyNow: async () => {
      const ok = await add('buy');
      if (ok) void navigate({ to: '/carrinho' });
      return ok;
    },
  };
}
