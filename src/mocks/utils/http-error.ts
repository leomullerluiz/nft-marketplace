import { HttpResponse } from 'msw';
import type { z } from 'zod';
import {
  RETRYABLE_ERROR_CODES,
  SERVER_ERROR_STATUS,
  type ApiErrorBody,
  type FieldErrors,
  type ServerErrorCode,
} from '@/contracts';

/** Mensagens padrão do servidor simulado (pt-BR). */
const DEFAULT_MESSAGES: Partial<Record<ServerErrorCode, string>> = {
  BAD_REQUEST: 'Requisição inválida.',
  UNAUTHENTICATED: 'Entre na sua conta para continuar.',
  SESSION_EXPIRED: 'Sua sessão expirou. Entre novamente.',
  INVALID_CREDENTIALS: 'E-mail ou senha incorretos.',
  FORBIDDEN: 'Você não tem acesso a este recurso.',
  NOT_FOUND: 'Recurso não encontrado.',
  NFT_NOT_FOUND: 'NFT não encontrado.',
  ORDER_NOT_FOUND: 'Pedido não encontrado.',
  ROUTE_NOT_FOUND: 'Rota não encontrada.',
  EMAIL_TAKEN: 'Este e-mail já está cadastrado.',
  USERNAME_TAKEN: 'Este nome de usuário já está em uso.',
  AVAILABILITY_CONFLICT: 'Quantidade indisponível para esta edição.',
  EDITION_SOLD_OUT: 'Esta edição está esgotada.',
  QUOTE_OUTDATED: 'Os valores mudaram desde a revisão.',
  QUOTE_EXPIRED: 'A cotação expirou. Revise o pedido novamente.',
  IDEMPOTENCY_CONFLICT: 'Esta tentativa de compra já foi usada com outros dados.',
  WALLET_REJECTED: 'A carteira recusou a conexão.',
  WALLET_DISCONNECTED: 'A carteira foi desconectada.',
  VERSION_CONFLICT: 'Seus dados foram alterados em outra aba.',
  VALIDATION_ERROR: 'Revise os campos destacados.',
  COUPON_INVALID: 'Código promocional inválido.',
  COUPON_EXPIRED: 'Este código promocional expirou.',
  CURRENT_PASSWORD_INVALID: 'A senha atual está incorreta.',
  RATE_LIMITED: 'Muitas requisições. Tente novamente em instantes.',
  INTERNAL_ERROR: 'Erro interno no servidor simulado.',
  SERVICE_UNAVAILABLE: 'Serviço temporariamente indisponível.',
};

export interface MockErrorExtra {
  message?: string;
  fieldErrors?: FieldErrors;
  details?: Record<string, unknown>;
}

/** Lançado pelos handlers; o roteador converte no envelope de erro do contrato. */
export class MockHttpError extends Error {
  constructor(
    readonly code: ServerErrorCode,
    readonly extra: MockErrorExtra = {},
  ) {
    super(extra.message ?? DEFAULT_MESSAGES[code] ?? code);
    this.name = 'MockHttpError';
  }
}

export function errorBody(
  code: ServerErrorCode,
  extra: MockErrorExtra = {},
  requestId?: string,
): ApiErrorBody {
  return {
    error: {
      code,
      message: extra.message ?? DEFAULT_MESSAGES[code] ?? code,
      ...(extra.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}),
      ...(extra.details ? { details: extra.details } : {}),
      retryable: RETRYABLE_ERROR_CODES.has(code),
      ...(requestId ? { requestId } : {}),
    },
  };
}

export function errorResponse(
  code: ServerErrorCode,
  extra: MockErrorExtra = {},
  requestId?: string,
) {
  return HttpResponse.json(errorBody(code, extra, requestId), {
    status: SERVER_ERROR_STATUS[code],
  });
}

/** Erros de validação do zod → `fieldErrors` por caminho ("collector.email"). */
export function fieldErrorsFrom(error: z.ZodError): FieldErrors {
  const fieldErrors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join('.') || '_';
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
}

export function validationError(error: z.ZodError): MockHttpError {
  return new MockHttpError('VALIDATION_ERROR', { fieldErrors: fieldErrorsFrom(error) });
}
