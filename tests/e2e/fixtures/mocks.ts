import type { Page } from '@playwright/test';
import type { KurioMocks, MockState } from '@/mocks/control/api';

/** Patch da API de controle com texto simples; preço no formato canônico ("1.25"). */
export interface NftPatch {
  price?: string;
  editions?: Array<{ id: string; available: number }>;
}
type ControlNftPatch = Parameters<KurioMocks['nft']['update']>[1];
type EventType = Parameters<KurioMocks['socket']['replayLast']>[0];

/**
 * Controle da API simulada a partir do teste. Tudo passa por
 * `window.__kurioMocks` na página: altera o banco do MSW e emite pelo servidor
 * Socket.IO simulado, chegando ao `socket.io-client` real do app.
 * A interface vem de `src/mocks/control/api.ts` (tipos importados, não duplicados).
 */
export class MocksController {
  constructor(private readonly page: Page) {}

  /** Espera o MSW e a API de controle (depois do primeiro `goto`). */
  async ready(): Promise<void> {
    await this.page.waitForFunction(() => window.__kurioMocks !== undefined);
    await this.page.evaluate(() => window.__kurioMocks!.ready);
  }

  /** Executa na página com a API pronta. `fn` é serializada: use só o argumento. */
  private async run<T, A>(fn: (arg: A) => T, arg: A): Promise<Awaited<T>> {
    await this.ready();
    return (await this.page.evaluate(fn as never, arg)) as Awaited<T>;
  }

  /** Banco + log de requisições/eventos: para verificar o resultado das operações. */
  state(): Promise<MockState> {
    return this.run(() => window.__kurioMocks!.getState(), null);
  }

  /** Troca o cenário sem resetar os dados. */
  setScenario(name: string | string[]): Promise<string[]> {
    return this.run((value) => window.__kurioMocks!.setScenario(value), name);
  }

  /** Volta às fixtures (opcionalmente com outro cenário) e limpa o estado do app. */
  reset(scenario?: string | string[]): Promise<void> {
    return this.run((value) => window.__kurioMocks!.reset(value ?? undefined), scenario ?? null);
  }

  updateNft(id: string, patch: NftPatch): Promise<void> {
    return this.run(({ id, patch }) => window.__kurioMocks!.nft.update(id, patch), {
      id,
      patch: patch as ControlNftPatch,
    });
  }

  resolveOrder(id: string, outcome: 'confirmed' | 'rejected', reason?: string): Promise<void> {
    return this.run(
      ({ id, outcome, reason }) =>
        window.__kurioMocks!.orders.resolve(id, outcome, reason ?? undefined),
      { id, outcome, reason: reason ?? null },
    );
  }

  /** Resolve os pagamentos vencidos (use depois de avançar o relógio). */
  processDueOrders(): Promise<number> {
    return this.run(() => window.__kurioMocks!.orders.processDue(), null);
  }

  /** Expira as sessões (de um usuário ou todas): a próxima requisição recebe 401. */
  expireSession(userId?: string): Promise<number> {
    return this.run(
      (value) => window.__kurioMocks!.session.expire(value ?? undefined),
      userId ?? null,
    );
  }

  /** Derruba as conexões abertas; o cliente reconecta sozinho. */
  dropSocket(): Promise<number> {
    return this.run(() => window.__kurioMocks!.socket.drop(), null);
  }

  /** Recusa (true) ou volta a aceitar (false) conexões de socket. */
  setSocketOffline(offline: boolean): Promise<void> {
    return this.run((value) => window.__kurioMocks!.socket.setOffline(value), offline);
  }

  /** Reenvia o último evento com o mesmo id (duplicata). */
  replayLastEvent(type?: EventType): Promise<boolean> {
    return this.run(
      (value) => window.__kurioMocks!.socket.replayLast(value ?? undefined),
      type ?? null,
    );
  }

  /** Emite um evento com versão anterior à atual (deve ser ignorado). */
  emitStaleEvent(resourceId: string): Promise<boolean> {
    return this.run((value) => window.__kurioMocks!.socket.emitStale(value), resourceId);
  }
}

export type { MockState };
