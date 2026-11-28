import { delay, http as mswHttp, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { apiUrl, server } from '@/test/msw-server';
import { createHttpClient, http, parseResponse } from './client';
import { AppError } from './errors';
import { CART_TOKEN_STORAGE_KEY, configureSessionBridge, sessionBridge } from './session-bridge';
import { z } from 'zod';

/** Handler de teste que devolve os headers recebidos. */
function echoHeaders() {
  server.use(
    mswHttp.get(apiUrl('/__echo'), ({ request }) =>
      HttpResponse.json(Object.fromEntries(request.headers.entries())),
    ),
  );
}

const errorBody = (code: string, retryable = false) => ({
  error: { code, message: code, retryable },
});

describe('headers de requisição', () => {
  it('sem sessão: sem Authorization, mas com X-Cart-Token e X-Request-Id', async () => {
    echoHeaders();
    const { data } = await http.get<Record<string, string>>('/__echo');
    expect(data.authorization).toBeUndefined();
    expect(data['x-cart-token']).toMatch(/^[0-9a-f-]{36}$/);
    expect(data['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('com sessão: Bearer token', async () => {
    echoHeaders();
    configureSessionBridge({ getToken: () => 'tok_ana_0123456789' });
    const { data } = await http.get<Record<string, string>>('/__echo');
    expect(data.authorization).toBe('Bearer tok_ana_0123456789');
  });

  it('o token do carrinho do visitante persiste entre requisições', async () => {
    echoHeaders();
    const first = await http.get<Record<string, string>>('/__echo');
    const second = await http.get<Record<string, string>>('/__echo');
    expect(second.data['x-cart-token']).toBe(first.data['x-cart-token']);
    expect(localStorage.getItem(CART_TOKEN_STORAGE_KEY)).toBe(first.data['x-cart-token']);
  });

  it('cada requisição tem id próprio; um id explícito é respeitado', async () => {
    echoHeaders();
    const a = await http.get<Record<string, string>>('/__echo');
    const b = await http.get<Record<string, string>>('/__echo');
    expect(a.data['x-request-id']).not.toBe(b.data['x-request-id']);
    const c = await http.get<Record<string, string>>('/__echo', {
      headers: { 'X-Request-Id': 'req_fixo' },
    });
    expect(c.data['x-request-id']).toBe('req_fixo');
  });

  it('não define Content-Type JSON fixo (FormData segue como multipart)', async () => {
    server.use(
      mswHttp.post(apiUrl('/__echo'), ({ request }) =>
        HttpResponse.json({ contentType: request.headers.get('content-type') }),
      ),
    );
    const json = await http.post<{ contentType: string }>('/__echo', { a: 1 });
    expect(json.data.contentType).toContain('application/json');
    const form = new FormData();
    form.append('file', new File(['x'], 'a.png', { type: 'image/png' }));
    const multipart = await http.post<{ contentType: string }>('/__echo', form);
    expect(multipart.data.contentType).toContain('multipart/form-data');
  });
});

describe('erros', () => {
  it('rejeita sempre com AppError', async () => {
    server.use(
      mswHttp.get(apiUrl('/__erro'), () =>
        HttpResponse.json(errorBody('NFT_NOT_FOUND'), { status: 404 }),
      ),
    );
    const error = await http.get('/__erro').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'NFT_NOT_FOUND', status: 404 });
  });

  it('sessão expirada: avisa uma única vez mesmo com 3 requisições em paralelo', async () => {
    const onExpired = vi.fn();
    configureSessionBridge({ getToken: () => 'tok_expirado_000001', onExpired });
    window.history.replaceState(null, '', '/checkout/pagamento?etapa=revisao');
    server.use(
      mswHttp.get(apiUrl('/__privado'), () =>
        HttpResponse.json(errorBody('SESSION_EXPIRED'), { status: 401 }),
      ),
    );

    const results = await Promise.allSettled([
      http.get('/__privado'),
      http.get('/__privado'),
      http.get('/__privado'),
    ]);

    expect(results.every((r) => r.status === 'rejected')).toBe(true);
    expect(onExpired).toHaveBeenCalledOnce();
    expect(onExpired).toHaveBeenCalledWith({
      href: '/checkout/pagamento?etapa=revisao',
      token: 'tok_expirado_000001',
    });
    window.history.replaceState(null, '', '/');
  });

  it('UNAUTHENTICATED só conta como expiração se havia token', async () => {
    const onExpired = vi.fn();
    server.use(
      mswHttp.get(apiUrl('/__privado'), () =>
        HttpResponse.json(errorBody('UNAUTHENTICATED'), { status: 401 }),
      ),
    );

    configureSessionBridge({ onExpired });
    await http.get('/__privado').catch(() => {});
    expect(onExpired).not.toHaveBeenCalled();

    configureSessionBridge({ getToken: () => 'tok_revogado_00001', onExpired });
    await http.get('/__privado').catch(() => {});
    expect(onExpired).toHaveBeenCalledOnce();
  });

  it('avisa com o token que a requisição enviou (não o atual)', async () => {
    const onExpired = vi.fn();
    server.use(
      mswHttp.get(apiUrl('/__privado'), () =>
        HttpResponse.json(errorBody('SESSION_EXPIRED'), { status: 401 }),
      ),
    );
    configureSessionBridge({ getToken: () => 'tok_atual_00000001', onExpired });
    await http
      .get('/__privado', { headers: { Authorization: 'Bearer tok_antigo_0000001' } })
      .catch(() => {});
    expect(onExpired).toHaveBeenCalledWith(
      expect.objectContaining({ token: 'tok_antigo_0000001' }),
    );
  });

  it('um novo token volta a poder avisar expiração', () => {
    const onExpired = vi.fn();
    configureSessionBridge({ onExpired });
    sessionBridge.notifyExpired('tok_a');
    sessionBridge.notifyExpired('tok_a');
    sessionBridge.notifyExpired('tok_b');
    expect(onExpired).toHaveBeenCalledTimes(2);
  });

  it('nenhum retry automático em 503 (o handler é chamado uma vez)', async () => {
    let calls = 0;
    server.use(
      mswHttp.get(apiUrl('/__instavel'), () => {
        calls += 1;
        return HttpResponse.json(errorBody('SERVICE_UNAVAILABLE', true), { status: 503 });
      }),
    );
    const error = await http.get('/__instavel').catch((e: unknown) => e);
    expect(error).toMatchObject({ code: 'SERVICE_UNAVAILABLE', retryable: true });
    expect(calls).toBe(1);
  });

  it('timeout → TIMEOUT', async () => {
    server.use(
      mswHttp.get(apiUrl('/__lento'), async () => {
        await delay(200);
        return HttpResponse.json({});
      }),
    );
    // O interceptador de XHR do MSW em Node não implementa `timeout` (no navegador o
    // XHR nativo implementa). O adaptador fetch do Axios aplica o timeout sozinho e
    // passa pelos mesmos interceptors; fetch em Node exige URL absoluta.
    const fast = createHttpClient({ timeout: 30, adapter: 'fetch', baseURL: apiUrl('') });
    await expect(fast.get('/__lento')).rejects.toMatchObject({ code: 'TIMEOUT', retryable: true });
  });

  it('falha de rede → NETWORK_ERROR', async () => {
    server.use(mswHttp.get(apiUrl('/__offline'), () => HttpResponse.error()));
    await expect(http.get('/__offline')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('cancelamento → ABORTED', async () => {
    server.use(
      mswHttp.get(apiUrl('/__lento'), async () => {
        await delay(200);
        return HttpResponse.json({});
      }),
    );
    const controller = new AbortController();
    const request = http.get('/__lento', { signal: controller.signal });
    controller.abort();
    await expect(request).rejects.toMatchObject({ code: 'ABORTED' });
  });
});

describe('parseResponse', () => {
  it('devolve o dado validado', () => {
    expect(parseResponse(z.object({ ok: z.boolean() }), { ok: true }, 'teste')).toEqual({
      ok: true,
    });
  });

  it('resposta fora do contrato → CONTRACT_MISMATCH, com log', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => parseResponse(z.object({ ok: z.boolean() }), { ok: 'sim' }, 'GET /teste')).toThrow(
      expect.objectContaining({ code: 'CONTRACT_MISMATCH' }),
    );
    expect(log).toHaveBeenCalledWith(
      '[contrato] resposta inválida em GET /teste',
      expect.any(Array),
    );
  });
});

describe('session bridge', () => {
  it('sem localStorage, o token do carrinho vale para a aba atual', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const first = sessionBridge.getCartToken();
    expect(sessionBridge.getCartToken()).toBe(first);
    getItem.mockRestore();
  });
});
