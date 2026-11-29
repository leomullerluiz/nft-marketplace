/**
 * Porta de inicialização (SPEC-21): a aplicação renderiza sem esperar o
 * Service Worker do MSW registrar, e as requisições HTTP e o socket aguardam
 * esta porta. Sem mocks (backend real), ela já nasce aberta.
 */
let gate: Promise<void> = Promise.resolve();

/** Fecha a porta até `ready` terminar (sucesso ou falha: a falha não trava o app). */
export function setStartupGate(ready: Promise<unknown>): void {
  gate = ready.then(
    () => undefined,
    () => undefined,
  );
}

export function afterStartup(): Promise<void> {
  return gate;
}
