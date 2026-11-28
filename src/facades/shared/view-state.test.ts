import { useQuery } from '@tanstack/react-query';
import { act, waitFor } from '@testing-library/react';
import { delay, http as mswHttp, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { api } from '@/services/api';
import { AppError } from '@/services/http';
import { apiUrl, server } from '@/test/msw-server';
import { renderHookWithProviders } from '@/test/render';
import { cartScope, rootKeys } from './keys';
import { toFacadeState, toViewState, type QueryLike } from './view-state';

const isEmptyList = (list: string[]) => list.length === 0;

describe('toViewState', () => {
  it.each([
    ['sem dado, sem erro', { data: undefined, error: null }, 'loading'],
    [
      'sem dado, com erro',
      { data: undefined, error: new AppError({ code: 'INTERNAL_ERROR' }) },
      'error',
    ],
    ['dado vazio', { data: [], error: null }, 'empty'],
    ['dado com itens', { data: ['a'], error: null }, 'success'],
    [
      'dado anterior + erro (refetch falhou)',
      { data: ['a'], error: new AppError({ code: 'NETWORK_ERROR' }) },
      'success',
    ],
    [
      'dado anterior vazio + erro',
      { data: [], error: new AppError({ code: 'NETWORK_ERROR' }) },
      'empty',
    ],
  ] as const)('%s → %s', (_label, query, expected) => {
    expect(toViewState<string[]>(query as never, isEmptyList)).toBe(expected);
  });

  it('sem isEmpty, qualquer dado é success', () => {
    expect(toViewState<string[]>({ data: [], error: null })).toBe('success');
  });
});

describe('toFacadeState', () => {
  const query = (overrides: Partial<QueryLike<string[]>>): QueryLike<string[]> => ({
    data: undefined,
    isPending: true,
    isFetching: true,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  });

  it('primeira carga não é "atualização em segundo plano"', () => {
    expect(toFacadeState(query({}))).toMatchObject({ view: 'loading', isRefreshing: false });
  });

  it('refetch com dado em tela é isRefreshing', () => {
    expect(toFacadeState(query({ data: ['a'], isPending: false }))).toMatchObject({
      view: 'success',
      isRefreshing: true,
    });
  });

  it('erro chega como AppError, inclusive quando há dado', () => {
    const state = toFacadeState(
      query({ data: ['a'], isPending: false, isFetching: false, error: new Error('x') }),
    );
    expect(state.view).toBe('success');
    expect(state.error).toBeInstanceOf(AppError);
  });

  it('retry chama refetch', () => {
    const refetch = vi.fn();
    toFacadeState(query({ refetch })).retry();
    expect(refetch).toHaveBeenCalledOnce();
  });
});

describe('integração com React Query + MSW', () => {
  function useHealth() {
    const result = useQuery({
      queryKey: ['public', 'health'],
      queryFn: ({ signal }) => api.health.check(signal),
    });
    return toFacadeState(result);
  }

  it('loading → success com dado do handler real', async () => {
    const { result } = await renderHookWithProviders(useHealth);
    expect(result.current.view).toBe('loading');
    await waitFor(() => expect(result.current.view).toBe('success'));
    expect(result.current.data?.status).toBe('ok');
  });

  it('erro na primeira carga → error; retry recupera', async () => {
    server.use(
      mswHttp.get(
        apiUrl('/health'),
        () =>
          HttpResponse.json(
            { error: { code: 'SERVICE_UNAVAILABLE', message: 'fora', retryable: true } },
            { status: 503 },
          ),
        { once: true },
      ),
    );
    const { result } = await renderHookWithProviders(useHealth);
    await waitFor(() => expect(result.current.view).toBe('error'));
    expect(result.current.error?.code).toBe('SERVICE_UNAVAILABLE');

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.view).toBe('success'));
    expect(result.current.error).toBeNull();
  });

  it('refetch em segundo plano mantém o dado e sinaliza isRefreshing', async () => {
    const { result, queryClient } = await renderHookWithProviders(useHealth);
    await waitFor(() => expect(result.current.view).toBe('success'));

    server.use(
      mswHttp.get(apiUrl('/health'), async () => {
        await delay(50);
        return HttpResponse.json({ status: 'ok', mocks: true, scenario: ['slow'] });
      }),
    );
    act(() => {
      void queryClient.invalidateQueries({ queryKey: ['public', 'health'] });
    });
    await waitFor(() => expect(result.current.isRefreshing).toBe(true));
    expect(result.current.data?.scenario).toEqual(['default']);
    await waitFor(() => expect(result.current.data?.scenario).toEqual(['slow']));
    expect(result.current.isRefreshing).toBe(false);
  });
});

describe('rootKeys', () => {
  it('isola dados privados por usuário e carrinho por escopo', () => {
    expect(rootKeys.privateOf('u-ana')).toEqual(['private', 'u-ana']);
    expect(rootKeys.cartOf(cartScope('u-ana', 'tok'))).toEqual(['cart', 'user:u-ana']);
    expect(rootKeys.cartOf(cartScope(null, 'tok'))).toEqual(['cart', 'guest:tok']);
  });
});
