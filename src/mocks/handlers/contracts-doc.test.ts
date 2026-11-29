/**
 * SPEC-22: todo endpoint dos handlers está documentado em docs/contracts.md
 * (método e rota no formato `GET /nfts/:id`). Endpoint novo sem documentação
 * quebra este teste.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const HANDLERS = path.resolve(__dirname);
const DOC = readFileSync(path.resolve(__dirname, '../../../docs/contracts.md'), 'utf8');

function routes(): string[] {
  const found: string[] = [];
  for (const file of readdirSync(HANDLERS).filter((name) => name.endsWith('.handlers.ts'))) {
    const source = readFileSync(path.join(HANDLERS, file), 'utf8');
    for (const match of source.matchAll(/route\('(\w+)', '([^']+)'/g)) {
      found.push(`${match[1]!.toUpperCase()} ${match[2]}`);
    }
  }
  return found;
}

describe('docs/contracts.md', () => {
  it('encontra os endpoints dos handlers', () => {
    expect(routes().length).toBeGreaterThan(30);
  });

  it.each(routes())('documenta %s', (endpoint) => {
    expect(DOC).toContain(`\`${endpoint}`);
  });
});
