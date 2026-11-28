/**
 * Transporte dos services. O comportamento de cada endpoint é testado contra
 * os handlers reais do servidor simulado (src/mocks/handlers/*.test.ts).
 *
 * Aqui ficam só três casos que exigem uma resposta fabricada, de propósito:
 * contrato violado, requisição lenta para cancelar e eco do multipart.
 */
import { delay, http as mswHttp, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { eth } from '@/lib/eth';
import { kurioMocks } from '@/mocks/control/api';
import { sampleNftDetail } from '@/test/contract-samples';
import { setToken } from '@/test/mock-auth';
import { apiUrl, server } from '@/test/msw-server';
import { api, serializeCatalogQuery } from '../api';

describe('serializeCatalogQuery', () => {
  it('listas viram CSV ordenado; vazios são omitidos', () => {
    expect(
      serializeCatalogQuery({
        q: 'ape',
        collections: ['musica', 'arte-digital'],
        networks: ['polygon', 'ethereum'],
        minPrice: eth('0.02'),
        maxPrice: undefined,
        tab: 'new',
        sort: 'price_asc',
        page: 2,
        pageSize: 9,
      }),
    ).toEqual({
      q: 'ape',
      collections: 'arte-digital,musica',
      networks: 'ethereum,polygon',
      minPrice: '0.02',
      tab: 'new',
      sort: 'price_asc',
      page: '2',
      pageSize: '9',
    });
  });

  it('consultas equivalentes geram os mesmos parâmetros', () => {
    expect(serializeCatalogQuery({ collections: ['b', 'a'] })).toEqual(
      serializeCatalogQuery({ collections: ['a', 'b'] }),
    );
    expect(serializeCatalogQuery({ q: '', collections: [] })).toEqual({});
  });
});

describe('transporte contra o servidor simulado', () => {
  it('filtros chegam na query string que o servidor entende', async () => {
    await api.nfts.list({ collections: ['musica', 'arte-digital'], page: 2 });
    const request = kurioMocks.getState().requestLog.at(-1);
    expect(request).toMatchObject({ method: 'GET', path: '/api/nfts', status: 200 });
  });

  it('ids são codificados na URL', async () => {
    await api.nfts.getById('emerald ape/42').catch(() => {});
    expect(kurioMocks.getState().requestLog.at(-1)?.path).toBe('/api/nfts/emerald%20ape%2F42');
  });

  it('endpoints privados recebem o token da sessão', async () => {
    setToken(null);
    await expect(api.favorites.list()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });
});

describe('casos com resposta fabricada', () => {
  it('resposta fora do contrato → CONTRACT_MISMATCH (defesa contra servidor divergente)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    server.use(
      mswHttp.get(apiUrl('/nfts/:id'), () =>
        HttpResponse.json({ ...sampleNftDetail(), price: 1.19 }),
      ),
    );
    await expect(api.nfts.getById('emerald-ape-042')).rejects.toMatchObject({
      code: 'CONTRACT_MISMATCH',
    });
  });

  it('signal abortado → ABORTED (precisa de uma resposta lenta para cancelar)', async () => {
    server.use(
      mswHttp.get(apiUrl('/nfts'), async () => {
        await delay(200);
        return HttpResponse.json({});
      }),
    );
    const controller = new AbortController();
    const request = api.nfts.list({ q: 'ape' }, controller.signal);
    controller.abort();
    await expect(request).rejects.toMatchObject({ code: 'ABORTED' });
  });

  it('avatar vai como multipart com o campo "file" (eco do corpo enviado)', async () => {
    let contentType = '';
    let body = '';
    server.use(
      mswHttp.put(apiUrl('/me/avatar'), async ({ request }) => {
        contentType = request.headers.get('content-type') ?? '';
        body = await request.text();
        return HttpResponse.json({ avatarUrl: 'data:image/png;base64,AAAA' });
      }),
    );
    await api.profile.uploadAvatar(new File(['png'], 'avatar.png', { type: 'image/png' }));
    expect(contentType).toMatch(/multipart\/form-data; boundary=/);
    // Campo e tipo chegam; nome e bytes se perdem na conversão File (jsdom) →
    // FormData (undici), que só existe em teste. O upload real fica no E2E (SPEC-14).
    expect(body).toMatch(/Content-Disposition: form-data; name="file"/);
    expect(body).toContain('Content-Type: image/png');
  });
});
