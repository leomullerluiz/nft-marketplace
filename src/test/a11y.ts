import { expect } from 'vitest';
import { axe } from 'vitest-axe';

/** Sem violações do axe no trecho renderizado (SPEC-19). */
export async function expectNoA11yViolations(container: Element): Promise<void> {
  expect(await axe(container)).toHaveNoViolations();
}
