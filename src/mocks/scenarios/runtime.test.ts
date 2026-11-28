import { describe, expect, it, vi } from 'vitest';
import { getDb } from '../db/database';
import { getActiveScenario } from '../scenario-selection';
import { SCENARIO_NAMES, SCENARIOS } from './registry';
import {
  activateScenario,
  currentScenario,
  getRequestLog,
  logRequest,
  planRequest,
  runQuoteHooks,
} from './runtime';

describe('registro de cenários', () => {
  it('todos os cenários da SPEC-06 existem', () => {
    expect(SCENARIO_NAMES.sort()).toEqual(
      [
        'default',
        'empty',
        'slow',
        'out-of-order',
        'offline',
        'server-error',
        'flaky',
        'session-expired',
        'forbidden',
        'signup-conflict',
        'favorites-fail',
        'price-change-checkout',
        'sold-out-checkout',
        'order-timeout',
        'payment-rejected',
        'payment-slow',
        'wallet-refused',
      ].sort(),
    );
    for (const scenario of Object.values(SCENARIOS)) expect(scenario.description).not.toBe('');
  });
});

describe('ativação', () => {
  it('padrão: sessão de 30 min e pagamento confirmado em 3s', () => {
    expect(activateScenario('default')).toMatchObject({
      names: ['default'],
      sessionTtlMs: 30 * 60_000,
      payment: { outcome: 'confirmed', afterMs: 3000 },
      refuseConnections: false,
    });
  });

  it('combina cenários e persiste a escolha', () => {
    const active = activateScenario(['slow', 'favorites-fail', 'payment-rejected']);
    expect(active.names).toEqual(['slow', 'favorites-fail', 'payment-rejected']);
    expect(active.latency).toEqual({ minMs: 2000, maxMs: 4000 });
    expect(active.rules).toHaveLength(2);
    expect(active.payment.outcome).toBe('rejected');
    expect(getActiveScenario()).toEqual(['slow', 'favorites-fail', 'payment-rejected']);
  });

  it('nome desconhecido é ignorado com aviso; sem nenhum válido vira default', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(activateScenario(['slow', 'inexistente']).names).toEqual(['slow']);
    expect(activateScenario('inexistente').names).toEqual(['default']);
    expect(warn).toHaveBeenCalledWith('[mocks] cenário desconhecido ignorado: inexistente');
  });

  it('offline recusa sockets; session-expired encurta a sessão', () => {
    expect(activateScenario('offline').refuseConnections).toBe(true);
    expect(activateScenario('session-expired').sessionTtlMs).toBe(10_000);
  });

  it('signup-conflict cria o usuário novo@kurio.dev', () => {
    activateScenario('signup-conflict');
    expect(getDb().users.some((u) => u.email === 'novo@kurio.dev')).toBe(true);
  });

  it('currentScenario ativa a seleção salva na primeira chamada', () => {
    expect(currentScenario().names).toEqual(['default']);
  });
});

describe('planejamento das requisições', () => {
  it('latência do ambiente (none nos testes) quando o cenário não define', () => {
    activateScenario('default');
    expect(planRequest('get', '/nfts')).toEqual({ latencyMs: 0, effect: null });
  });

  it('mesma semente → mesma sequência de latências', () => {
    activateScenario('slow');
    const first = Array.from({ length: 5 }, () => planRequest('get', '/nfts').latencyMs);
    activateScenario('slow');
    const second = Array.from({ length: 5 }, () => planRequest('get', '/nfts').latencyMs);
    expect(second).toEqual(first);
    for (const ms of first) expect(ms).toBeGreaterThanOrEqual(2000);
    for (const ms of first) expect(ms).toBeLessThanOrEqual(4000);
  });

  it('out-of-order: atrasos decrescentes (a 1ª responde por último)', () => {
    activateScenario('out-of-order');
    const delays = Array.from({ length: 5 }, () => planRequest('get', '/nfts').latencyMs);
    expect(delays).toEqual([1500, 900, 400, 150, 150]);
    expect(planRequest('get', '/nfts/:id').latencyMs).toBe(0);
  });

  it('flaky: falha 2 vezes por rota e depois normaliza', () => {
    activateScenario('flaky');
    const codes = Array.from({ length: 3 }, () => planRequest('get', '/cart').effect);
    expect(codes).toEqual([
      { type: 'error', code: 'SERVICE_UNAVAILABLE', times: 2 },
      { type: 'error', code: 'SERVICE_UNAVAILABLE', times: 2 },
      null,
    ]);
    // Contagem independente por rota.
    expect(planRequest('get', '/nfts').effect).toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
  });

  it('regra respeita método e rota', () => {
    activateScenario('favorites-fail');
    expect(planRequest('get', '/me/favorites').effect).toBeNull();
    expect(planRequest('put', '/me/favorites/:nftId').effect).toMatchObject({
      code: 'INTERNAL_ERROR',
    });
  });

  it('order-timeout só na 1ª tentativa', () => {
    activateScenario('order-timeout');
    expect(planRequest('post', '/orders').effect).toMatchObject({ type: 'timeout-after-commit' });
    expect(planRequest('post', '/orders').effect).toBeNull();
  });

  it('reativar zera os contadores', () => {
    activateScenario('order-timeout');
    planRequest('post', '/orders');
    activateScenario('order-timeout');
    expect(planRequest('post', '/orders').effect).toMatchObject({ type: 'timeout-after-commit' });
  });

  it('empty e offline', () => {
    activateScenario(['empty', 'offline']);
    expect(planRequest('get', '/nfts').effect).toEqual({ type: 'empty' });
    expect(planRequest('get', '/cart').effect).toEqual({ type: 'network-error' });
  });

  it('delay soma ao atraso base', () => {
    SCENARIOS.__teste = {
      name: '__teste',
      description: 'teste',
      rules: [{ match: { route: '*' }, effect: { type: 'delay', ms: 300 } }],
    };
    activateScenario('__teste');
    expect(planRequest('get', '/nfts').latencyMs).toBe(300);
    delete SCENARIOS.__teste;
  });
});

describe('ganchos de cotação e log', () => {
  it('disparam uma vez por ativação e só quando o gancho aceita', () => {
    const hook = vi.fn((ctx: { purpose: string }) => ctx.purpose === 'review');
    SCENARIOS.__gancho = { name: '__gancho', description: 'teste', beforeQuote: hook };
    activateScenario('__gancho');
    runQuoteHooks({ owner: 'user:u-ana', purpose: 'summary' });
    runQuoteHooks({ owner: 'user:u-ana', purpose: 'review' });
    runQuoteHooks({ owner: 'user:u-ana', purpose: 'review' });
    expect(hook).toHaveBeenCalledTimes(2);
    delete SCENARIOS.__gancho;
  });

  it('log de requisições limitado às 500 mais recentes', () => {
    for (let i = 0; i < 510; i += 1)
      logRequest({ method: 'GET', path: `/api/${i}`, status: 200, at: i });
    const log = getRequestLog();
    expect(log).toHaveLength(500);
    expect(log[0]?.path).toBe('/api/10');
  });
});
