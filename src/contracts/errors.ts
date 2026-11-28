import { z } from 'zod';

/** Códigos que o servidor (simulado) envia, com o status HTTP de cada um. */
export const SERVER_ERROR_STATUS = {
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  SESSION_EXPIRED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  NFT_NOT_FOUND: 404,
  ORDER_NOT_FOUND: 404,
  ROUTE_NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  USERNAME_TAKEN: 409,
  AVAILABILITY_CONFLICT: 409,
  EDITION_SOLD_OUT: 409,
  QUOTE_OUTDATED: 409,
  IDEMPOTENCY_CONFLICT: 409,
  WALLET_REJECTED: 409,
  WALLET_DISCONNECTED: 409,
  VERSION_CONFLICT: 409,
  QUOTE_EXPIRED: 410,
  VALIDATION_ERROR: 422,
  COUPON_INVALID: 422,
  COUPON_EXPIRED: 422,
  CURRENT_PASSWORD_INVALID: 422,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

export type ServerErrorCode = keyof typeof SERVER_ERROR_STATUS;

export const ServerErrorCodeSchema = z.enum(
  Object.keys(SERVER_ERROR_STATUS) as [ServerErrorCode, ...ServerErrorCode[]],
);

/** Gerados no cliente pela camada HTTP (SPEC-05), nunca enviados pelo servidor. */
export const CLIENT_ERROR_CODES = [
  'NETWORK_ERROR',
  'TIMEOUT',
  'ABORTED',
  'CONTRACT_MISMATCH',
] as const;
export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[number];

export type ErrorCode = ServerErrorCode | ClientErrorCode;

/** Falhas transitórias: podem ser repetidas sem risco (retry/backoff). */
export const RETRYABLE_ERROR_CODES: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  'RATE_LIMITED',
  'INTERNAL_ERROR',
  'SERVICE_UNAVAILABLE',
  'NETWORK_ERROR',
  'TIMEOUT',
]);

export const FieldErrorsSchema = z.record(z.string(), z.array(z.string()));
export type FieldErrors = z.infer<typeof FieldErrorsSchema>;

/** Envelope de toda resposta de erro da API. */
export const ApiErrorBodySchema = z.object({
  error: z.object({
    code: ServerErrorCodeSchema,
    message: z.string().min(1),
    fieldErrors: FieldErrorsSchema.optional(),
    details: z.record(z.string(), z.unknown()).optional(),
    retryable: z.boolean(),
    requestId: z.string().optional(),
  }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>;

export function isServerErrorCode(value: unknown): value is ServerErrorCode {
  return typeof value === 'string' && value in SERVER_ERROR_STATUS;
}
