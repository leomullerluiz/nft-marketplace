import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SCENARIO,
  MOCK_SCENARIO_STORAGE_KEY,
  getActiveScenario,
  resetScenarioMemory,
  setActiveScenario,
} from './scenario-selection';

afterEach(() => resetScenarioMemory());

describe('seleção de cenário de mock', () => {
  it('sem nada definido usa o cenário padrão', () => {
    expect(getActiveScenario()).toEqual([DEFAULT_SCENARIO]);
  });

  it('aceita um nome, uma lista ou uma string separada por vírgula', () => {
    expect(setActiveScenario('slow')).toEqual(['slow']);
    expect(setActiveScenario(['slow', 'favorites-fail'])).toEqual(['slow', 'favorites-fail']);
    expect(setActiveScenario(' slow , favorites-fail ')).toEqual(['slow', 'favorites-fail']);
  });

  it('valor vazio ou ausente volta ao padrão', () => {
    expect(setActiveScenario(undefined)).toEqual([DEFAULT_SCENARIO]);
    expect(setActiveScenario('')).toEqual([DEFAULT_SCENARIO]);
    expect(setActiveScenario([' ', ''])).toEqual([DEFAULT_SCENARIO]);
  });

  it('persiste na chave compartilhada com E2E e painel de mocks', () => {
    setActiveScenario('order-timeout');
    expect(JSON.parse(localStorage.getItem(MOCK_SCENARIO_STORAGE_KEY)!)).toEqual(['order-timeout']);
    resetScenarioMemory();
    expect(getActiveScenario()).toEqual(['order-timeout']);
  });

  it('lê o valor gravado por outro agente (ex.: Playwright via addInitScript)', () => {
    localStorage.setItem(MOCK_SCENARIO_STORAGE_KEY, JSON.stringify(['payment-rejected']));
    expect(getActiveScenario()).toEqual(['payment-rejected']);
  });

  it('ignora JSON inválido no storage', () => {
    localStorage.setItem(MOCK_SCENARIO_STORAGE_KEY, '{quebrado');
    expect(getActiveScenario()).toEqual([DEFAULT_SCENARIO]);
  });

  it('continua em memória quando o storage falha', () => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error('QuotaExceeded');
    };
    try {
      expect(setActiveScenario('slow')).toEqual(['slow']);
      expect(getActiveScenario()).toEqual(['slow']);
    } finally {
      Storage.prototype.setItem = original;
    }
  });
});
