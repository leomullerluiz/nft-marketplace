/**
 * Cenário de mock ativo. A SPEC-06 implementa o runtime dos cenários e lê
 * daqui; Storybook (`parameters.mockScenario`), testes E2E e o painel de mocks
 * escrevem na mesma chave do localStorage.
 */
import { env } from '@/lib/env';

export const MOCK_SCENARIO_STORAGE_KEY = 'kurio:mock-scenario';
/** Cenário quando nada foi escolhido (`VITE_MOCK_SCENARIO`, padrão "default"). */
export const DEFAULT_SCENARIO = env.VITE_MOCK_SCENARIO;

export type ScenarioSelection = string[];

function normalize(value: unknown): ScenarioSelection {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const names = list.map((name) => String(name).trim()).filter(Boolean);
  return names.length > 0 ? names : [DEFAULT_SCENARIO];
}

export function setActiveScenario(value: string | string[] | undefined): ScenarioSelection {
  const selection = normalize(value);
  try {
    localStorage.setItem(MOCK_SCENARIO_STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Storage indisponível (modo privado): segue com o cenário em memória.
  }
  memory = selection;
  return selection;
}

let memory: ScenarioSelection | null = null;

export function getActiveScenario(): ScenarioSelection {
  if (memory) return memory;
  try {
    const stored = localStorage.getItem(MOCK_SCENARIO_STORAGE_KEY);
    if (stored) return normalize(JSON.parse(stored));
  } catch {
    // JSON inválido ou storage indisponível: usa o default.
  }
  return [DEFAULT_SCENARIO];
}

/** Só para testes: esquece o valor em memória. */
export function resetScenarioMemory(): void {
  memory = null;
}
