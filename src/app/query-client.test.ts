import { http as mswHttp, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { notify } from '@/lib/notify';
import { api } from '@/services/api';
import { AppError } from '@/services/http';
import { apiUrl, server } from '@/test/msw-server';
import {
  createQueryClient,
  queryRetryDelay,
  QUERY_RETRY_LIMIT,
  reportBackgroundError,
  shouldRetryQuery,
} from './query-client';

const appError = (code: ConstructorParameters<typeof AppError>[0]['code']) =>
  new AppError({ code });

describe('política de retry', () => {
  it('erros transitórios retentam até 2 vezes', () => {
    for (const code of [
      'SERVICE_UNAVAILABLE',
      'NETWORK_ERROR',
      'TIMEOUT',
      'RATE_LIMITED',
    ] as const) {
      expect(shouldRetryQuery(0, appError(code))).toBe(true);
      expect(shouldRetryQuery(1, appError(code))).toBe(true);
      expect(shouldRetryQuery(QUERY_RETRY_LIMIT, appError(code))).toBe(false);
    }
  });

  it.each([
    'NOT_FOUND',
    'NFT_NOT_FOUND',
    'VALIDATION_ERROR',
    'FORBIDDEN',
    'SESSION_EXPIRED',
    'ABORTED',
    'CONTRACT_MISMATCH',
  ] as const)('%s nunca retenta', (code) => {
    expect(shouldRetryQuery(0, appError(code))).toBe(false);
  });

  it('backoff 1s, 2s, 4s, teto de 8s', () => {
    expect([0, 1, 2, 3, 10].map(queryRetryDelay)).toEqual([1000, 2000, 4000, 8000, 8000]);
  });

  it('mutations nunca retentam', () => {
    expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(false);
  });

  it('503 real: 1 tentativa + 2 retentativas, depois falha', async () => {
    let calls = 0;
    server.use(
      mswHttp.get(apiUrl('/health'), () => {
        calls += 1;
        return HttpResponse.json(
          { error: { code: 'SERVICE_UNAVAILABLE', message: 'fora', retryable: true } },
          { status: 503 },
        );
      }),
    );
    const client = createQueryClient({ retryDelay: () => 0 });
    await expect(
      client.fetchQuery({
        queryKey: ['health'],
        queryFn: ({ signal }) => api.health.check(signal),
      }),
    ).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
    expect(calls).toBe(3);
  });

  it('404 real: uma única tentativa', async () => {
    let calls = 0;
    server.use(
      mswHttp.get(apiUrl('/health'), () => {
        calls += 1;
        return HttpResponse.json(
          { error: { code: 'NOT_FOUND', message: 'x', retryable: false } },
          { status: 404 },
        );
      }),
    );
    const client = createQueryClient({ retryDelay: () => 0 });
    await expect(
      client.fetchQuery({
        queryKey: ['health'],
        queryFn: ({ signal }) => api.health.check(signal),
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(calls).toBe(1);
  });

  it('padrões de cache', () => {
    const defaults = createQueryClient().getDefaultOptions().queries;
    expect(defaults).toMatchObject({
      staleTime: 30_000,
      gcTime: 300_000,
      refetchOnWindowFocus: true,
    });
  });
});

describe('reportBackgroundError', () => {
  const query = (data: unknown, meta?: { silent?: boolean }) =>
    ({ state: { data }, meta }) as Parameters<typeof reportBackgroundError>[1];

  it('avisa quando um refetch falha com dado já em tela', () => {
    const spy = vi.spyOn(notify, 'error').mockReturnValue('id');
    reportBackgroundError(appError('NETWORK_ERROR'), query(['a']));
    expect(spy).toHaveBeenCalledWith('Não foi possível atualizar os dados.', {
      description: 'Mostrando a última versão carregada.',
      id: 'background-refresh-error',
    });
  });

  it.each([
    ['primeira carga (a tela mostra o erro)', appError('NETWORK_ERROR'), query(undefined)],
    ['cancelamento', appError('ABORTED'), query(['a'])],
    ['sessão (a SPEC-09 trata)', appError('SESSION_EXPIRED'), query(['a'])],
    ['query silenciosa', appError('NETWORK_ERROR'), query(['a'], { silent: true })],
  ])('não avisa em %s', (_label, error, q) => {
    const spy = vi.spyOn(notify, 'error').mockReturnValue('id');
    reportBackgroundError(error, q);
    expect(spy).not.toHaveBeenCalled();
  });

  it('está ligado ao QueryCache: refetch real que falha com dado em tela avisa uma vez', async () => {
    const spy = vi.spyOn(notify, 'error').mockReturnValue('id');
    const client = createQueryClient({ retryDelay: () => 0 });
    const options = {
      queryKey: ['health'],
      queryFn: ({ signal }: { signal: AbortSignal }) => api.health.check(signal),
    };
    await client.fetchQuery(options); // primeira carga ok (handler real)
    expect(spy).not.toHaveBeenCalled();

    server.use(mswHttp.get(apiUrl('/health'), () => HttpResponse.error()));
    await expect(client.fetchQuery({ ...options, staleTime: 0 })).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
    expect(spy).toHaveBeenCalledOnce();
    expect(client.getQueryData(['health'])).toMatchObject({ status: 'ok' }); // última versão mantida
  });
});
