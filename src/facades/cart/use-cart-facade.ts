import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AddCartItemInput, Cart } from '@/contracts';
import { notify } from '@/lib/notify';
import { api } from '@/services/api';
import { normalizeError, type AppError } from '@/services/http';
import { toFacadeState, type Facade } from '../shared/view-state';
import { cartKeys, cartQueries } from './cart.queries';
import { hasBlockingIssues, withoutItem, withQuantity } from './cart-rules';
import { useAddToCart } from './use-add-to-cart';
import { useCartScope } from './use-cart-scope';

export const QUANTITY_DEBOUNCE_MS = 400;
export const UNDO_DURATION_MS = 5000;

export interface CartFacade extends Facade<Cart> {
  itemCount: number;
  addItem(input: AddCartItemInput): Promise<void>;
  /** Otimista e com debounce por linha: cliques seguidos enviam só o valor final. */
  updateQuantity(itemId: string, quantity: number): Promise<void>;
  /** Imediata, com toast "Desfazer". */
  removeItem(itemId: string): Promise<void>;
  /** Readiciona o último item removido. */
  undoRemove(): Promise<void>;
  applyCoupon(code: string): Promise<boolean>;
  removeCoupon(): Promise<void>;
  couponError: AppError | null;
  clearCouponError(): void;
  pending: {
    add: boolean;
    update: Record<string, boolean>;
    remove: Record<string, boolean>;
    coupon: boolean;
  };
  /** Estoque insuficiente/esgotado: não dá para seguir para o pagamento. */
  hasBlockingIssues: boolean;
}

interface PendingLine {
  timer: ReturnType<typeof setTimeout> | undefined;
  quantity: number;
  /** Quantidade antes da sequência de cliques (rollback). */
  base: number;
  waiters: Array<() => void>;
}

type Removed = Pick<AddCartItemInput, 'nftId' | 'editionId' | 'quantity'> & { name: string };

/** Carrinho do usuário (ou do visitante): mutations gravam a resposta direto no cache. */
export function useCartFacade(): CartFacade {
  const queryClient = useQueryClient();
  const scope = useCartScope();
  const queryKey = cartKeys.detail(scope);
  const result = useQuery(cartQueries.detail(scope));
  const facade = toFacadeState(result, (cart) => cart.items.length === 0);
  const addMutation = useAddToCart();

  const [updating, setUpdating] = useState<Record<string, boolean>>({});
  const [removing, setRemoving] = useState<Record<string, boolean>>({});
  const [couponPending, setCouponPending] = useState(false);
  const [couponError, setCouponError] = useState<AppError | null>(null);
  const lines = useRef(new Map<string, PendingLine>());
  const sequence = useRef(new Map<string, number>());
  const lastRemoved = useRef<Removed | null>(null);

  const save = useCallback(
    (cart: Cart) => queryClient.setQueryData(queryKey, cart),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, scope],
  );
  const current = () => queryClient.getQueryData<Cart>(queryKey);

  const flush = useCallback(
    async (itemId: string) => {
      const line = lines.current.get(itemId);
      if (!line) return;
      lines.current.delete(itemId);
      const seq = (sequence.current.get(itemId) ?? 0) + 1;
      sequence.current.set(itemId, seq);
      try {
        const cart = await api.cart.updateItem(itemId, { quantity: line.quantity });
        // Só a resposta mais recente desta linha vale.
        if (sequence.current.get(itemId) === seq) save(cart);
      } catch (cause) {
        const error = normalizeError(cause);
        const cart = current();
        if (cart && sequence.current.get(itemId) === seq)
          save(withQuantity(cart, itemId, line.base));
        const available = error.details.available;
        notify.error(
          typeof available === 'number'
            ? `Estoque mudou: você pode levar no máximo ${available} desta edição.`
            : 'Não foi possível alterar a quantidade.',
          {
            id: `cart-qty-${itemId}`,
            description: typeof available === 'number' ? undefined : error.message,
          },
        );
        if (error.is('AVAILABILITY_CONFLICT', 'EDITION_SOLD_OUT')) {
          void queryClient.invalidateQueries({ queryKey });
        }
      } finally {
        if (!lines.current.has(itemId)) setUpdating(({ [itemId]: _done, ...rest }) => rest);
        line.waiters.forEach((resolve) => resolve());
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, scope, save],
  );

  // Saiu da tela com alteração pendente: envia já (não perde o último clique).
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);
  useEffect(() => {
    const pending = lines.current;
    return () => {
      for (const [itemId, line] of pending) {
        if (line.timer) clearTimeout(line.timer);
        void flushRef.current(itemId);
      }
    };
  }, []);

  const updateQuantity = useCallback(
    (itemId: string, quantity: number) =>
      new Promise<void>((resolve) => {
        const cart = current();
        const item = cart?.items.find((entry) => entry.id === itemId);
        if (!cart || !item || quantity < 1) {
          resolve();
          return;
        }
        let line = lines.current.get(itemId);
        if (!line) {
          line = { timer: undefined, quantity, base: item.quantity, waiters: [] };
          lines.current.set(itemId, line);
        }
        if (line.timer) clearTimeout(line.timer);
        line.quantity = quantity;
        line.waiters.push(resolve);
        save(withQuantity(cart, itemId, quantity));
        setUpdating((state) => ({ ...state, [itemId]: true }));
        line.timer = setTimeout(() => void flush(itemId), QUANTITY_DEBOUNCE_MS);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [flush, save],
  );

  const addItem = useCallback(
    async (input: AddCartItemInput) => {
      await addMutation.mutateAsync(input);
    },
    [addMutation],
  );

  const undoRemove = useCallback(async () => {
    const removed = lastRemoved.current;
    if (!removed) return;
    lastRemoved.current = null;
    try {
      const cart = await api.cart.addItem({
        nftId: removed.nftId,
        editionId: removed.editionId,
        quantity: removed.quantity,
      });
      save(cart);
      notify.dismiss('cart-removed');
    } catch (cause) {
      notify.error(`Não foi possível devolver ${removed.name} ao carrinho.`, {
        description: normalizeError(cause).message,
      });
    }
  }, [save]);

  const removeItem = useCallback(
    async (itemId: string) => {
      const cart = current();
      const item = cart?.items.find((entry) => entry.id === itemId);
      if (!cart || !item) return;
      const pendingLine = lines.current.get(itemId);
      if (pendingLine?.timer) clearTimeout(pendingLine.timer);
      lines.current.delete(itemId);
      save(withoutItem(cart, itemId));
      setRemoving((state) => ({ ...state, [itemId]: true }));
      try {
        save(await api.cart.removeItem(itemId));
        lastRemoved.current = {
          nftId: item.nftId,
          editionId: item.editionId,
          quantity: item.quantity,
          name: item.nft.name,
        };
        notify.success('Removido do carrinho', {
          id: 'cart-removed',
          description: `${item.nft.name} · edição ${item.editionLabel}`,
          duration: UNDO_DURATION_MS,
          action: { label: 'Desfazer', onClick: () => void undoRemove() },
        });
      } catch (cause) {
        save(cart);
        notify.error(`Não foi possível remover ${item.nft.name}.`, {
          description: normalizeError(cause).message,
        });
      } finally {
        setRemoving(({ [itemId]: _done, ...rest }) => rest);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [save, undoRemove],
  );

  const applyCoupon = useCallback(
    async (code: string) => {
      setCouponPending(true);
      setCouponError(null);
      try {
        save(await api.cart.applyCoupon({ code }));
        return true;
      } catch (cause) {
        setCouponError(normalizeError(cause));
        return false;
      } finally {
        setCouponPending(false);
      }
    },
    [save],
  );

  const removeCoupon = useCallback(async () => {
    setCouponPending(true);
    setCouponError(null);
    try {
      save(await api.cart.removeCoupon());
    } catch (cause) {
      notify.error('Não foi possível remover o cupom.', {
        description: normalizeError(cause).message,
      });
    } finally {
      setCouponPending(false);
    }
  }, [save]);

  return {
    ...facade,
    itemCount: result.data?.itemCount ?? 0,
    addItem,
    updateQuantity,
    removeItem,
    undoRemove,
    applyCoupon,
    removeCoupon,
    couponError,
    clearCouponError: () => setCouponError(null),
    pending: {
      add: addMutation.isPending,
      update: updating,
      remove: removing,
      coupon: couponPending,
    },
    hasBlockingIssues: hasBlockingIssues(result.data),
  };
}
