import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/test/msw-server';
import { createTestQueryClient } from '@/test/query-client';
import { ensureNftDetail, nftKeys } from './nft.queries';

describe('ensureNftDetail', () => {
  it('carrega e guarda o NFT no cache público', async () => {
    const queryClient = createTestQueryClient();
    const nft = await ensureNftDetail(queryClient, 'emerald-ape-042');
    expect(nft).toMatchObject({ id: 'emerald-ape-042', name: 'Emerald Ape #042' });
    expect(queryClient.getQueryData(nftKeys.detail('emerald-ape-042'))).toBe(nft);
    expect(nftKeys.detail('x')[0]).toBe('public');
  });

  it('NFT inexistente → null (a rota mostra o 404)', async () => {
    await expect(ensureNftDetail(createTestQueryClient(), 'nao-existe')).resolves.toBeNull();
  });

  it('outros erros seguem para o componente de erro', async () => {
    server.use(
      http.get('*/nfts/:id', () => HttpResponse.json({ code: 'INTERNAL' }, { status: 500 })),
    );
    await expect(ensureNftDetail(createTestQueryClient(), 'emerald-ape-042')).rejects.toMatchObject(
      {
        code: expect.any(String),
      },
    );
  });
});
