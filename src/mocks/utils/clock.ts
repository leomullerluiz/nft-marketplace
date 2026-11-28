/**
 * Relógio dos mocks. Usa `Date.now()` para que `page.clock` (Playwright) e
 * `vi.useFakeTimers()` controlem expiração de sessão, cotação e pagamento.
 */
export const clock = {
  now: (): number => Date.now(),
  iso: (offsetMs = 0): string => new Date(Date.now() + offsetMs).toISOString(),
};
