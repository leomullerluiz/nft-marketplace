import axios from 'axios';
import { ZodError } from 'zod';
import {
  ApiErrorBodySchema,
  RETRYABLE_ERROR_CODES,
  type ErrorCode,
  type FieldErrors,
} from '@/contracts';

/** Mensagens em pt-BR para erros sem mensagem do servidor. */
export const DEFAULT_ERROR_MESSAGES: Partial<Record<ErrorCode, string>> = {
  NETWORK_ERROR: 'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
  TIMEOUT: 'O servidor demorou para responder. Tente novamente.',
  ABORTED: 'A requisição foi cancelada.',
  CONTRACT_MISMATCH: 'Recebemos uma resposta inesperada. Tente novamente em instantes.',
  INTERNAL_ERROR: 'Algo deu errado do nosso lado. Tente novamente.',
  SERVICE_UNAVAILABLE: 'O serviço está indisponível no momento. Tente novamente.',
  RATE_LIMITED: 'Muitas tentativas seguidas. Aguarde um instante e tente de novo.',
  UNAUTHENTICATED: 'Entre na sua conta para continuar.',
  SESSION_EXPIRED: 'Sua sessão expirou. Entre novamente para continuar.',
  FORBIDDEN: 'Você não tem acesso a este recurso.',
  NOT_FOUND: 'Não encontramos o que você procurava.',
  BAD_REQUEST: 'Não foi possível processar a solicitação.',
  VALIDATION_ERROR: 'Revise os campos destacados.',
};

export interface AppErrorInit {
  code: ErrorCode;
  message?: string;
  status?: number | null;
  fieldErrors?: FieldErrors;
  details?: Record<string, unknown>;
  retryable?: boolean;
  requestId?: string;
  cause?: unknown;
}

/** Único tipo de erro que chega às facades e à UI (nunca `AxiosError` cru). */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number | null;
  readonly fieldErrors: FieldErrors;
  readonly details: Record<string, unknown>;
  readonly retryable: boolean;
  readonly requestId?: string;

  constructor(init: AppErrorInit) {
    super(
      init.message ?? DEFAULT_ERROR_MESSAGES[init.code] ?? DEFAULT_ERROR_MESSAGES.INTERNAL_ERROR,
      {
        cause: init.cause,
      },
    );
    this.name = 'AppError';
    this.code = init.code;
    this.status = init.status ?? null;
    this.fieldErrors = init.fieldErrors ?? {};
    this.details = init.details ?? {};
    this.retryable = init.retryable ?? RETRYABLE_ERROR_CODES.has(init.code);
    this.requestId = init.requestId;
  }

  /** Sessão ausente ou expirada (a SPEC-09 decide o que fazer). */
  isAuth(): boolean {
    return this.code === 'SESSION_EXPIRED' || this.code === 'UNAUTHENTICATED';
  }

  is(...codes: ErrorCode[]): boolean {
    return codes.includes(this.code);
  }

  /** Cancelamento de requisição obsoleta: nunca deve aparecer para o usuário. */
  isAbort(): boolean {
    return this.code === 'ABORTED';
  }
}

/** Código provável quando a resposta de erro não traz o envelope do contrato. */
function codeFromStatus(status: number): ErrorCode {
  if (status === 400) return 'BAD_REQUEST';
  if (status === 401) return 'UNAUTHENTICATED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 408) return 'TIMEOUT';
  if (status === 422) return 'VALIDATION_ERROR';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 503) return 'SERVICE_UNAVAILABLE';
  return 'INTERNAL_ERROR';
}

/** Converte qualquer falha (Axios, zod, desconhecida) em `AppError`. */
export function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  if (axios.isCancel(error)) {
    return new AppError({ code: 'ABORTED', cause: error });
  }

  if (axios.isAxiosError(error)) {
    if (error.response) {
      const { status, data, headers } = error.response;
      const envelope = ApiErrorBodySchema.safeParse(data);
      if (envelope.success) {
        const body = envelope.data.error;
        return new AppError({
          code: body.code,
          message: body.message,
          status,
          fieldErrors: body.fieldErrors,
          details: body.details,
          retryable: body.retryable,
          requestId: body.requestId ?? (headers?.['x-request-id'] as string | undefined),
          cause: error,
        });
      }
      return new AppError({ code: codeFromStatus(status), status, cause: error });
    }
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return new AppError({ code: 'TIMEOUT', cause: error });
    }
    return new AppError({ code: 'NETWORK_ERROR', cause: error });
  }

  if (error instanceof ZodError) {
    return new AppError({ code: 'CONTRACT_MISMATCH', cause: error });
  }

  return new AppError({
    code: 'INTERNAL_ERROR',
    retryable: false,
    cause: error,
  });
}
