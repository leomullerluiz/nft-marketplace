import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { sampleOrder } from '@/test/contract-samples';
import { loginAs } from '@/test/mock-auth';
import { server } from '@/test/msw-server';
import { createTestQueryClient } from '@/test/query-client';
import { loadOrder, orderKeys } from './order.queries';

describe('loadOrder', () => {
  it('chave privada isolada por usuário', () => {
    expect(orderKeys.detail('u-1', 'o-1')).toEqual(['private', 'u-1', 'orders', 'detail', 'o-1']);
    expect(orderKeys.all('u-1')).toEqual(['private', 'u-1', 'orders']);
  });

  it('pedido inexistente → not-found', async () => {
    const { user } = await loginAs('ana');
    await expect(loadOrder(createTestQueryClient(), user.id, 'ord_nao_existe')).resolves.toEqual({
      status: 'not-found',
    });
  });

  it('pedido de outra conta → forbidden', async () => {
    const { user } = await loginAs('ana');
    server.use(
      http.get('*/orders/:id', () =>
        HttpResponse.json(
          { error: { code: 'FORBIDDEN', message: 'Sem acesso', retryable: false } },
          { status: 403 },
        ),
      ),
    );
    await expect(loadOrder(createTestQueryClient(), user.id, 'ord_1')).resolves.toEqual({
      status: 'forbidden',
    });
  });

  it('devolve o pedido e guarda no cache do usuário', async () => {
    const { user } = await loginAs('ana');
    const order = sampleOrder({ id: 'ord_1' });
    server.use(http.get('*/orders/:id', () => HttpResponse.json(order)));
    const queryClient = createTestQueryClient();
    await expect(loadOrder(queryClient, user.id, 'ord_1')).resolves.toMatchObject({
      status: 'ok',
      order: { id: 'ord_1' },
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
    await expect(loadOrder(createTestQueryClient(), user.id, 'ord_1')).rejects.toBeInstanceOf(
      Error,
    );
  });
});
