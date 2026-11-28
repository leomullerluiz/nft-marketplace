/**
 * Runtime dos cenários: combina os cenários ativos e decide, para cada
 * requisição, a latência e o efeito (erro, falha de rede, atraso, timeout,
 * vazio). Tudo derivado da semente: mesma configuração → mesmo comportamento.
 */
import { env } from '@/lib/env';
import { getActiveScenario, setActiveScenario } from '../scenario-selection';
import { createRandom, type Random } from '../utils/random';
import { SCENARIOS } from './registry';
import type { HttpMethod, QuoteHookContext, Scenario, ScenarioEffect, ScenarioRule } from './types';

const DEFAULT_SESSION_TTL_MS = 30 * 60_000;
const DEFAULT_PAYMENT = { outcome: 'confirmed' as const, afterMs: 3000 };

export interface ActiveScenario {
  names: string[];
  latency: Scenario['latency'];
  rules: ScenarioRule[];
  sessionTtlMs: number;
  refuseConnections: boolean;
  payment: NonNullable<Scenario['payment']>;
  beforeQuote: Array<{ name: string; hook: NonNullable<Scenario['beforeQuote']> }>;
}

export interface RequestPlan {
  latencyMs: number;
  effect: ScenarioEffect | null;
}

export interface RequestLogEntry {
  method: string;
  path: string;
  status: number;
  at: number;
}

let active: ActiveScenario | null = null;
let random: Random = createRandom(env.VITE_MOCK_SEED);
/** Aplicações de cada regra com `times` (chave: índice da regra + rota). */
const ruleHits = new Map<string, number>();
/** Chamadas por rota (para `delay-sequence`). */
const routeCalls = new Map<string, number>();
const firedQuoteHooks = new Set<string>();
const requestLog: RequestLogEntry[] = [];

function merge(names: string[]): ActiveScenario {
  const scenarios = names.map((name) => SCENARIOS[name]!).filter(Boolean);
  const merged: ActiveScenario = {
    names: scenarios.map((s) => s.name),
    latency: undefined,
    rules: [],
    sessionTtlMs: DEFAULT_SESSION_TTL_MS,
    refuseConnections: false,
    payment: DEFAULT_PAYMENT,
    beforeQuote: [],
  };
  for (const scenario of scenarios) {
    if (scenario.latency) merged.latency = scenario.latency;
    if (scenario.rules) merged.rules.push(...scenario.rules);
    if (scenario.sessionTtlMs) merged.sessionTtlMs = scenario.sessionTtlMs;
    if (scenario.socket?.refuseConnections) merged.refuseConnections = true;
    if (scenario.payment) merged.payment = scenario.payment;
    if (scenario.beforeQuote)
      merged.beforeQuote.push({ name: scenario.name, hook: scenario.beforeQuote });
  }
  return merged;
}

/** Ativa cenários (nomes desconhecidos são ignorados com aviso). */
export function activateScenario(value?: string | string[]): ActiveScenario {
  const requested = value === undefined ? getActiveScenario() : setActiveScenario(value);
  const known = requested.filter((name) => {
    const ok = name in SCENARIOS;
    if (!ok) console.warn(`[mocks] cenário desconhecido ignorado: ${name}`);
    return ok;
  });
  const names = known.length > 0 ? known : ['default'];
  active = merge(names);
  random = createRandom(env.VITE_MOCK_SEED);
  ruleHits.clear();
  routeCalls.clear();
  firedQuoteHooks.clear();
  for (const name of names) SCENARIOS[name]!.onActivate?.();
  return active;
}

export function currentScenario(): ActiveScenario {
  return active ?? activateScenario();
}

function envLatency(): number {
  switch (env.VITE_MOCK_LATENCY) {
    case 'none':
      return 0;
    case 'fixed':
      return 50;
    default:
      return 150 + Math.floor(random.next() * 251);
  }
}

function matches(rule: ScenarioRule, method: HttpMethod, route: string): boolean {
  if (rule.match.method && rule.match.method !== method) return false;
  return rule.match.route === '*' || rule.match.route === route;
}

/** Decide latência e efeito de uma requisição (consome contadores). */
export function planRequest(method: HttpMethod, route: string): RequestPlan {
  const scenario = currentScenario();
  const routeKey = `${method} ${route}`;
  const call = routeCalls.get(routeKey) ?? 0;
  routeCalls.set(routeKey, call + 1);

  const { latency } = scenario;
  let latencyMs = latency
    ? latency.minMs + Math.floor(random.next() * (latency.maxMs - latency.minMs + 1))
    : envLatency();
  let effect: ScenarioEffect | null = null;

  scenario.rules.forEach((rule, index) => {
    if (effect || !matches(rule, method, route)) return;
    const candidate = rule.effect;
    if (candidate.type === 'delay') {
      latencyMs += candidate.ms;
      return;
    }
    if (candidate.type === 'delay-sequence') {
      const { sequence } = candidate;
      latencyMs = sequence[Math.min(call, sequence.length - 1)] ?? latencyMs;
      return;
    }
    if ('times' in candidate && candidate.times !== undefined) {
      const key = `${index}:${routeKey}`;
      const hits = ruleHits.get(key) ?? 0;
      if (hits >= candidate.times) return;
      ruleHits.set(key, hits + 1);
    }
    effect = candidate;
  });

  return { latencyMs, effect };
}

/** Roda os ganchos de cotação ainda não disparados nesta ativação. */
export function runQuoteHooks(context: QuoteHookContext): void {
  for (const { name, hook } of currentScenario().beforeQuote) {
    if (firedQuoteHooks.has(name)) continue;
    if (hook(context)) firedQuoteHooks.add(name);
  }
}

export function logRequest(entry: RequestLogEntry): void {
  requestLog.push(entry);
  if (requestLog.length > 500) requestLog.shift();
}

export function getRequestLog(): RequestLogEntry[] {
  return [...requestLog];
}

export function resetRuntime(): void {
  active = null;
  ruleHits.clear();
  routeCalls.clear();
  firedQuoteHooks.clear();
  requestLog.length = 0;
}
