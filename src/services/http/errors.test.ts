import { AxiosError, AxiosHeaders, CanceledError, type AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AppError, normalizeError } from './errors';

function axiosResponseError(status: number, data: unknown, headers: Record<string, string> = {}) {
  const config = { headers: new AxiosHeaders() };
  const response = { status, data, headers, statusText: '', config } as unknown as AxiosResponse;
  return new AxiosError('falhou', 'ERR_BAD_RESPONSE', config, {}, response);
}

const envelope = (error: Record<string, unknown>) => ({ error });

describe('normalizeError', () => {
  it('envelope 409 preserva código, mensagem, detalhes e requestId', () => {
    const error = normalizeError(
      axiosResponseError(
        409,
        envelope({
          code: 'AVAILABILITY_CONFLICT',
          message: 'Restam apenas 2 unidades da edição 1/50.',
          details: { available: 2 },
          retryable: false,
          requestId: 'req_1',
        }),
      ),
    );
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({
      code: 'AVAILABILITY_CONFLICT',
      message: 'Restam apenas 2 unidades da edição 1/50.',
      status: 409,
      details: { available: 2 },
      retryable: false,
      requestId: 'req_1',
    });
  });

  it('envelope 422 traz os erros por campo', () => {
    const error = normalizeError(
      axiosResponseError(
        422,
        envelope({
          code: 'VALIDATION_ERROR',
          message: 'Revise os campos.',
          fieldErrors: { email: ['E-mail já cadastrado'] },
          retryable: false,
        }),
      ),
    );
    expect(error.fieldErrors).toEqual({ email: ['E-mail já cadastrado'] });
    expect(error.is('VALIDATION_ERROR', 'BAD_REQUEST')).toBe(true);
  });

  it('o retryable do servidor prevalece sobre o padrão do código', () => {
    const error = normalizeError(
      axiosResponseError(
        503,
        envelope({ code: 'SERVICE_UNAVAILABLE', message: 'Manutenção', retryable: false }),
      ),
    );
    expect(error.retryable).toBe(false);
  });

  it('usa o x-request-id da resposta quando o envelope não traz', () => {
    const error = normalizeError(
      axiosResponseError(404, envelope({ code: 'NFT_NOT_FOUND', message: 'x', retryable: false }), {
        'x-request-id': 'req_header',
      }),
    );
    expect(error.requestId).toBe('req_header');
  });

  it('timeout do Axios → TIMEOUT, repetível', () => {
    const error = normalizeError(new AxiosError('timeout of 50ms exceeded', 'ECONNABORTED'));
    expect(error).toMatchObject({ code: 'TIMEOUT', retryable: true, status: null });
    expect(error.message).toBe('O servidor demorou para responder. Tente novamente.');
  });

  it('sem resposta (offline) → NETWORK_ERROR, repetível', () => {
    const error = normalizeError(new AxiosError('Network Error', 'ERR_NETWORK'));
    expect(error).toMatchObject({ code: 'NETWORK_ERROR', retryable: true });
  });

  it('cancelamento → ABORTED, nunca repetível', () => {
    const error = normalizeError(new CanceledError());
    expect(error).toMatchObject({ code: 'ABORTED', retryable: false });
    expect(error.isAbort()).toBe(true);
  });

  it.each([
    [500, 'INTERNAL_ERROR', true],
    [502, 'INTERNAL_ERROR', true],
    [503, 'SERVICE_UNAVAILABLE', true],
    [429, 'RATE_LIMITED', true],
    [400, 'BAD_REQUEST', false],
    [401, 'UNAUTHENTICATED', false],
    [403, 'FORBIDDEN', false],
    [404, 'NOT_FOUND', false],
    [408, 'TIMEOUT', true],
    [422, 'VALIDATION_ERROR', false],
    [418, 'INTERNAL_ERROR', true],
  ])('%i sem envelope → %s (retryable %s)', (status, code, retryable) => {
    const error = normalizeError(axiosResponseError(status, '<html>erro</html>'));
    expect(error).toMatchObject({ code, status, retryable });
  });

  it('erro de schema (zod) → CONTRACT_MISMATCH', () => {
    const zodError = z.string().safeParse(1).error;
    expect(normalizeError(zodError)).toMatchObject({ code: 'CONTRACT_MISMATCH' });
  });

  it('erro desconhecido → INTERNAL_ERROR não repetível, guardando a causa', () => {
    const cause = new TypeError('undefined is not a function');
    const error = normalizeError(cause);
    expect(error).toMatchObject({ code: 'INTERNAL_ERROR', retryable: false });
    expect(error.cause).toBe(cause);
  });

  it('AppError passa direto', () => {
    const original = new AppError({ code: 'FORBIDDEN' });
    expect(normalizeError(original)).toBe(original);
  });
});

describe('AppError', () => {
  it('isAuth reconhece sessão ausente ou expirada', () => {
    expect(new AppError({ code: 'SESSION_EXPIRED' }).isAuth()).toBe(true);
    expect(new AppError({ code: 'UNAUTHENTICATED' }).isAuth()).toBe(true);
    expect(new AppError({ code: 'FORBIDDEN' }).isAuth()).toBe(false);
  });

  it('mensagem padrão em pt-BR e fallback genérico', () => {
    expect(new AppError({ code: 'FORBIDDEN' }).message).toBe('Você não tem acesso a este recurso.');
    expect(new AppError({ code: 'EMAIL_TAKEN' }).message).toBe(
      'Algo deu errado do nosso lado. Tente novamente.',
    );
    expect(new AppError({ code: 'EMAIL_TAKEN', message: 'E-mail já cadastrado' }).message).toBe(
      'E-mail já cadastrado',
    );
  });

  it('valores padrão', () => {
    const error = new AppError({ code: 'NOT_FOUND' });
    expect(error).toMatchObject({ status: null, fieldErrors: {}, details: {}, name: 'AppError' });
  });
});
