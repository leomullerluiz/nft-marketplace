import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { sampleOrder } from '@/test/contract-samples';
import { loginAs } from '@/test/mock-auth';
import { server } from '@/test/msw-server';
import { createTestQueryClient } from '@/test/query-client';
import { ensureOrderDetail, orderKeys } from './order.queries';

describe('ensureOrderDetail', () => {
  it('chave privada isolada por usuário', () => {
    expect(orderKeys.detail('u-1', 'o-1')).toEqual(['private', 'u-1', 'orders', 'detail', 'o-1']);
    expect(orderKeys.all('u-1')).toEqual(['private', 'u-1', 'orders']);
  });

  it('pedido inexistente → null (a rota mostra o 404)', async () => {
    const { user } = await loginAs('ana');
    await expect(
      ensureOrderDetail(createTestQueryClient(), user.id, 'ord_nao_existe'),
    ).resolves.toBeNull();
  });

  it('devolve o pedido e guarda no cache do usuário', async () => {
    const { user } = await loginAs('ana');
    const order = sampleOrder({ id: 'ord_1' });
    server.use(http.get('*/orders/:id', () => HttpResponse.json(order)));
    const queryClient = createTestQueryClient();
    await expect(ensureOrderDetail(queryClient, user.id, 'ord_1')).resolves.toMatchObject({
      id: 'ord_1',
    });
    expect(queryClient.getQueryData(orderKeys.detail(user.id, 'ord_1'))).toMatchObject({
      id: 'ord_1',
    });
  });

  it('outros erros seguem para o componente de erro', async () => {
    const { user } = await loginAs('ana');
    server.use(
      http.get('*/orders/:id', () => HttpResponse.json({ code: 'INTERNAL' }, { status: 500 })),
    );
    await expect(
      ensureOrderDetail(createTestQueryClient(), user.id, 'ord_1'),
    ).rejects.toBeInstanceOf(Error);
  });
});
