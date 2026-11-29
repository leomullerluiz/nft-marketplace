import { act, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import * as announceModule from '@/lib/announce';
import { activateScenario } from '@/mocks/scenarios/runtime';
import { api } from '@/services/api';
import { server } from '@/test/msw-server';
import { renderHookWithProviders } from '@/test/render';
import { SEARCH_DEBOUNCE_MS, useCatalogFacade } from './use-catalog-facade';

async function setup(route = '/') {
  const utils = await renderHookWithProviders(() => useCatalogFacade(), { route });
  await waitFor(() => expect(utils.result.current.view).not.toBe('loading'), { timeout: 4000 });
  return utils;
}

const names = (items: Array<{ name: string }>) => items.map((item) => item.name);

describe('useCatalogFacade', () => {
  it('carrega a primeira página com facetas e meta', async () => {
    const { result } = await setup();
    expect(result.current.view).toBe('success');
    expect(result.current.items).toHaveLength(10);
    expect(result.current.meta).toMatchObject({ page: 1, total: 60 });
    expect(result.current.facets?.collections.length).toBeGreaterThan(0);
  });

  it('lê os filtros da URL e envia à API', async () => {
    const { result } = await setup('/?redes=polygon&ordem=menor-preco');
    expect(result.current.query).toMatchObject({ redes: ['polygon'], ordem: 'menor-preco' });
    expect(result.current.items.length).toBeGreaterThan(0);
    const prices = result.current.items.map((item) => Number(item.price));
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('respostas fora de ordem: vale a última busca e a anterior é abortada', async () => {
    // Sinal de cada chamada ao service (o Axios cancela a requisição quando ele aborta).
    const signals = new Map<string | undefined, AbortSignal | undefined>();
    const list = api.nfts.list;
    const spy = vi.spyOn(api.nfts, 'list').mockImplementation((query, signal) => {
      signals.set(query.q, signal);
      return list(query, signal);
    });
    const { result } = await setup();
    // Atrasos decrescentes: a 1ª busca ("ape") responderia depois da 2ª ("apex").
    activateScenario('out-of-order');

    act(() => result.current.submitSearch('ape'));
    await waitFor(() => expect(signals.has('ape')).toBe(true));
    act(() => result.current.submitSearch('apex'));

    await waitFor(() => expect(result.current.query.busca).toBe('apex'));
    await waitFor(() => expect(result.current.isRefreshing).toBe(false), { timeout: 4000 });
    expect(signals.get('ape')?.aborted).toBe(true);
    expect(signals.get('apex')?.aborted).toBe(false);
    // Mesmo depois do tempo da resposta obsoleta, nenhum "Ape" aparece.
    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect(result.current.view).toBe('empty');
    expect(names(result.current.items)).not.toContain('Emerald Ape #042');
    spy.mockRestore();
  });

  it('busca digitada só vai à URL após o debounce', async () => {
    const { result, router } = await setup();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    act(() => {
      result.current.setSearch('em');
      result.current.setSearch('emerald');
    });
    expect(result.current.query.busca).toBeUndefined();
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS));
    vi.useRealTimers();
    await waitFor(() => expect(result.current.query.busca).toBe('emerald'));
    expect(router.history.length).toBe(1); // replace: não empilha histórico
  });

  it('mantém os itens durante a troca de filtro (isRefreshing) e volta à página 1', async () => {
    const { result } = await setup('/?pagina=2');
    const before = names(result.current.items);
    server.use(
      http.get('*/nfts', async () => {
        await delay(150);
        return undefined;
      }),
    );
    act(() => result.current.toggleCollection('musica'));
    await waitFor(() => expect(result.current.isRefreshing).toBe(true));
    expect(names(result.current.items)).toEqual(before);
    expect(result.current.view).toBe('success');
    await waitFor(() => expect(result.current.isRefreshing).toBe(false));
    expect(result.current.query).toMatchObject({ colecoes: ['musica'], pagina: 1 });
    expect(result.current.items.every((item) => item.collection.slug === 'musica')).toBe(true);
    expect(result.current.activeFilterCount).toBe(1);
  });

  it('erro após sucesso mantém os dados e expõe o erro', async () => {
    const { result } = await setup();
    server.use(
      http.get('*/nfts', () =>
        HttpResponse.json(
          { error: { code: 'INTERNAL_ERROR', message: 'Falha', retryable: false } },
          { status: 500 },
        ),
      ),
    );
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.error?.code).toBe('INTERNAL_ERROR'));
    expect(result.current.view).toBe('success');
    expect(result.current.items).toHaveLength(10);
  });

  it('primeira carga com erro → view error; tentar de novo carrega', async () => {
    let fail = true;
    server.use(
      http.get('*/nfts', () =>
        fail
          ? HttpResponse.json(
              { error: { code: 'INTERNAL_ERROR', message: 'Falha', retryable: false } },
              { status: 500 },
            )
          : undefined,
      ),
    );
    const { result } = await setup();
    expect(result.current.view).toBe('error');
    fail = false;
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.view).toBe('success'));
  });

  it('página além do fim vai para a última', async () => {
    const { result } = await setup('/?pagina=99');
    await waitFor(() => expect(result.current.query.pagina).toBe(6));
    await waitFor(() => expect(result.current.items).toHaveLength(10));
  });

  it('anuncia a contagem a cada novo resultado', async () => {
    const spy = vi.spyOn(announceModule, 'announce');
    const { result } = await setup();
    act(() => result.current.toggleNetwork('solana'));
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(expect.stringMatching(/^\d+ NFTs encontrados$/)),
    );
    act(() => result.current.submitSearch('nada-com-isso'));
    await waitFor(() => expect(spy).toHaveBeenCalledWith('Nenhum NFT encontrado'));
    spy.mockRestore();
  });

  it('limpar filtros mantém aba e ordem', async () => {
    const { result } = await setup('/?busca=ape&colecoes=musica&aba=novos&ordem=populares');
    act(() => result.current.clearFilters());
    await waitFor(() =>
      expect(result.current.query).toMatchObject({
        colecoes: [],
        aba: 'novos',
        ordem: 'populares',
      }),
    );
    expect(result.current.query.busca).toBeUndefined();
  });

  it('prefetch da próxima página quando ocioso', async () => {
    const { queryClient } = await setup();
    await waitFor(() =>
      expect(
        queryClient
          .getQueryCache()
          .getAll()
          .some((query) => (query.queryKey[3] as { page?: number } | undefined)?.page === 2),
      ).toBe(true),
    );
  });
});
