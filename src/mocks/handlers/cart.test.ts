import { describe, expect, it } from 'vitest';
import { CartSchema } from '@/contracts';
import { eth } from '@/lib/eth';
import { api } from '@/services/api';
import { CART_TOKEN_STORAGE_KEY, sessionBridge } from '@/services/http';
import { loginAs, setToken } from '@/test/mock-auth';
import { kurioMocks } from '../control/api';

const emerald = { nftId: 'emerald-ape-042', editionId: '1-50' as const };

describe('carrinho do visitante', () => {
  it('começa vazio e é identificado pelo X-Cart-Token', async () => {
    const cart = await api.cart.get();
    expect(cart).toMatchObject({ owner: { type: 'guest' }, items: [], itemCount: 0, version: 0 });
    expect(localStorage.getItem(CART_TOKEN_STORAGE_KEY)).toBe(sessionBridge.getCartToken());
  });

  it('adicionar a mesma edição soma a quantidade; version cresce', async () => {
    const first = await api.cart.addItem({ ...emerald, quantity: 1 });
    const second = await api.cart.addItem({ ...emerald, quantity: 1 });
    expect(second.items).toHaveLength(1);
    expect(second.items[0]).toMatchObject({
      quantity: 2,
      unitPrice: '1.19',
      priceAtAdd: '1.19',
      available: 12,
    });
    expect(second.itemCount).toBe(2);
    expect(second.version).toBe(first.version + 1);
    expect(CartSchema.safeParse(second).success).toBe(true);
  });

  it('acima do limite → 409 com o disponível', async () => {
    await expect(api.cart.addItem({ ...emerald, quantity: 4 })).rejects.toMatchObject({
      code: 'AVAILABILITY_CONFLICT',
      status: 409,
      details: { available: 3 },
      fieldErrors: { quantity: ['Máximo de 3'] },
    });
  });

  it('edição esgotada → 409 EDITION_SOLD_OUT', async () => {
    await expect(
      api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-1', quantity: 1 }),
    ).rejects.toMatchObject({
      code: 'EDITION_SOLD_OUT',
    });
  });

  it('NFT inexistente → 404', async () => {
    await expect(
      api.cart.addItem({ nftId: 'nao-existe', editionId: '1-50', quantity: 1 }),
    ).rejects.toMatchObject({
      code: 'NFT_NOT_FOUND',
    });
  });

  it('alterar e remover itens', async () => {
    const cart = await api.cart.addItem({ ...emerald, quantity: 1 });
    const itemId = cart.items[0]!.id;
    expect((await api.cart.updateItem(itemId, { quantity: 3 })).items[0]?.quantity).toBe(3);
    await expect(api.cart.updateItem(itemId, { quantity: 4 })).rejects.toMatchObject({
      code: 'AVAILABILITY_CONFLICT',
    });
    expect((await api.cart.removeItem(itemId)).items).toEqual([]);
    await expect(api.cart.removeItem(itemId)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('quantidade inválida → 422 com mensagem do contrato', async () => {
    const cart = await api.cart.addItem({ ...emerald, quantity: 1 });
    await expect(api.cart.updateItem(cart.items[0]!.id, { quantity: 0 })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: { quantity: ['A quantidade mínima é 1'] },
    });
  });

  it('carrinhos de visitantes diferentes são isolados', async () => {
    await api.cart.addItem({ ...emerald, quantity: 1 });
    localStorage.setItem(CART_TOKEN_STORAGE_KEY, '0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e99');
    expect((await api.cart.get()).items).toEqual([]);
  });
});

describe('cupom', () => {
  it('válido, inválido e expirado', async () => {
    await api.cart.addItem({ ...emerald, quantity: 1 });
    expect((await api.cart.applyCoupon({ code: 'kurio10' })).coupon).toEqual({ code: 'KURIO10' });
    await expect(api.cart.applyCoupon({ code: 'XYZ' })).rejects.toMatchObject({
      code: 'COUPON_INVALID',
      status: 422,
    });
    await expect(api.cart.applyCoupon({ code: 'EXPIRADO' })).rejects.toMatchObject({
      code: 'COUPON_EXPIRED',
    });
    expect((await api.cart.get()).coupon).toEqual({ code: 'KURIO10' });
    expect((await api.cart.removeCoupon()).coupon).toBeNull();
  });
});

describe('carrinho do usuário', () => {
  it('bruno já tem 1 item (fixtures)', async () => {
    await loginAs('bruno');
    const cart = await api.cart.get();
    expect(cart.owner).toEqual({ type: 'user', userId: 'u-bruno' });
    expect(cart.items.map((i) => i.nft.name)).toEqual(['Ivory Baron #088']);
  });

  it('login preserva o carrinho do visitante (merge soma linhas iguais)', async () => {
    const guestToken = sessionBridge.getCartToken();
    await api.cart.addItem({ ...emerald, quantity: 2 });
    await api.cart.addItem({ nftId: 'ivory-baron-088', editionId: '1-50', quantity: 1 });
    await loginAs('bruno');
    const merged = await api.cart.merge({ guestCartToken: guestToken });
    expect(merged.items.map((i) => [i.nft.name, i.quantity])).toEqual([
      ['Ivory Baron #088', 2],
      ['Emerald Ape #042', 2],
    ]);
    setToken(null);
    expect((await api.cart.get()).items).toEqual([]);
  });

  it('merge exige sessão', async () => {
    await expect(
      api.cart.merge({ guestCartToken: '0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e01' }),
    ).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    });
  });

  it('mudança de preço e de estoque aparece como problema da linha', async () => {
    await api.cart.addItem({ ...emerald, quantity: 3 });
    kurioMocks.nft.update('emerald-ape-042', {
      price: eth('1.31'),
      editions: [{ id: '1-50', available: 2 }],
    });
    const [item] = (await api.cart.get()).items;
    expect(item?.unitPrice).toBe('1.31');
    expect(item?.issues).toEqual([
      { code: 'PRICE_CHANGED', previousPrice: '1.19', currentPrice: '1.31' },
      { code: 'INSUFFICIENT_AVAILABILITY', requested: 3, available: 2 },
    ]);
    kurioMocks.nft.update('emerald-ape-042', { editions: [{ id: '1-50', available: 0 }] });
    expect((await api.cart.get()).items[0]?.issues).toContainEqual({ code: 'EDITION_SOLD_OUT' });
  });
});
