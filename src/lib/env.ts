import { z } from 'zod';

/** Variáveis `VITE_*` chegam como string; booleanos aceitam apenas "true" ou "false". */
const booleanFlag = z.enum(['true', 'false']).transform((value) => value === 'true');

export const EnvSchema = z.object({
  VITE_API_BASE_URL: z.string().min(1).default('/api'),
  VITE_SOCKET_URL: z.url().default('wss://realtime.kurio.mock'),
  VITE_HTTP_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
  VITE_ENABLE_MOCKS: booleanFlag.default(true),
  VITE_MOCK_SCENARIO: z.string().min(1).default('default'),
  VITE_MOCK_SEED: z.coerce.number().int().default(42),
  VITE_MOCK_LATENCY: z.enum(['variable', 'fixed', 'none']).default('variable'),
  VITE_ENABLE_MOCK_PANEL: booleanFlag.default(false),
  /** Conexão Socket.IO (desligada nos testes unitários de página: sem servidor de socket). */
  VITE_ENABLE_REALTIME: booleanFlag.default(true),
});

export type Env = z.infer<typeof EnvSchema>;

export class InvalidEnvError extends Error {
  constructor(details: string) {
    super(`Variáveis de ambiente inválidas. Confira o .env.example.\n${details}`);
    this.name = 'InvalidEnvError';
  }
}

/** Valida o ambiente e falha cedo, na inicialização, se algum valor for inválido. */
export function parseEnv(raw: Record<string, unknown>): Env {
  const result = EnvSchema.safeParse(raw);
  if (!result.success) {
    throw new InvalidEnvError(z.prettifyError(result.error));
  }
  return result.data;
}

export const env: Env = parseEnv(import.meta.env);
