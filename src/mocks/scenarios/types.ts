import type { ServerErrorCode } from '@/contracts';
import type { OwnerKey } from '../db/types';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

export type ScenarioEffect =
  /** Responde com o erro do contrato; `times`: só nas N primeiras chamadas (por rota). */
  | { type: 'error'; code: ServerErrorCode; times?: number }
  /** Falha de rede (sem resposta). */
  | { type: 'network-error'; times?: number }
  /** Atraso fixo extra. */
  | { type: 'delay'; ms: number }
  /** Atraso por ordem de chamada: [1200, 600, 150] → a 1ª responde por último. */
  | { type: 'delay-sequence'; sequence: number[] }
  /** Executa a operação e responde depois do timeout do cliente. */
  | { type: 'timeout-after-commit'; times?: number }
  /** Listagem vazia. */
  | { type: 'empty' };

export interface ScenarioRule {
  /** `route` é o padrão registrado no handler ("/nfts/:id") ou `*` (qualquer rota). */
  match: { method?: HttpMethod; route: string };
  effect: ScenarioEffect;
}

export interface QuoteHookContext {
  owner: OwnerKey;
  purpose: 'summary' | 'review';
}

export interface Scenario {
  name: string;
  description: string;
  /** Sobrepõe a latência do ambiente (`VITE_MOCK_LATENCY`). */
  latency?: { minMs: number; maxMs: number };
  rules?: ScenarioRule[];
  /** Duração da sessão após o login. */
  sessionTtlMs?: number;
  socket?: { refuseConnections?: boolean };
  payment?: { outcome: 'confirmed' | 'rejected'; afterMs: number; reason?: string };
  /** Executado ao ativar o cenário (e após reset). */
  onActivate?: () => void;
  /** Executado antes de cotar; disparado uma vez por ativação. */
  beforeQuote?: (context: QuoteHookContext) => boolean;
}
