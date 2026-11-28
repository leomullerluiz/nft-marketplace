// vitest-axe declara o matcher no namespace global `Vi`, que o Vitest atual não usa.
// Esta declaração liga `toHaveNoViolations` ao `expect` do Vitest.
import 'vitest';
import type { AxeMatchers } from 'vitest-axe/matchers';

declare module 'vitest' {
  // O parâmetro precisa se chamar `T` para fundir com a declaração do Vitest.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
  interface Assertion<T = any> extends AxeMatchers {}
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface AsymmetricMatchersContaining extends AxeMatchers {}
}
