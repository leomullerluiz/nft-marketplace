import { describe, expect, it } from 'vitest';
import { api } from '@/services/api';
import { sessionBridge } from '@/services/http';
import { FIXTURE_PASSWORD } from '@/test/mock-auth';
import { createTestSession } from '@/test/session';

describe('merge do carrinho ao entrar', () => {
  it('soma o carrinho do visitante ao de bruno, respeitando o estoque, e renova o token', async () => {
    // Bruno já tem 1 × Ivory Baron 1/50 (fixture). O visitante adiciona 3 iguais + 2 Emerald.
    await api.cart.addItem({ nftId: 'ivory-baron-088', editionId: '1-50', quantity: 3 });
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    const guestToken = sessionBridge.getCartToken();

    const session = createTestSession();
    const stop = session.controller.start();
    await session.controller.login({ email: 'bruno@kurio.dev', password: FIXTURE_PASSWORD });

    const cart = await api.cart.get();
    expect(cart.owner).toEqual({ type: 'user', userId: 'u-bruno' });
    const quantities = Object.fromEntries(cart.items.map((item) => [item.nftId, item.quantity]));
    // 1 + 3 = 4, limitado ao máximo por pedido (3).
    expect(quantities['ivory-baron-088']).toBe(3);
    expect(quantities['emerald-ape-042']).toBe(2);
    expect(sessionBridge.getCartToken()).not.toBe(guestToken);
    stop();
  });
});
