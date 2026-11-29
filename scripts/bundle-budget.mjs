#!/usr/bin/env node
/**
 * Orçamento de bundle (SPEC-21): falha se os chunks do carregamento inicial
 * passarem do limite (gzip). Rode depois de `npm run build:demo`.
 * Medição de 29/11/2026: principal 202 KB, MSW 47 KB.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const ASSETS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../dist/assets');
const BUDGETS = [
  { name: 'bundle principal (index)', pattern: /^index-.*\.js$/, maxKb: 215 },
  { name: 'MSW (browser)', pattern: /^browser-.*\.js$/, maxKb: 55 },
];

const files = readdirSync(ASSETS);
let failed = false;
for (const budget of BUDGETS) {
  const file = files.find((name) => budget.pattern.test(name));
  if (!file) {
    console.error(`✗ ${budget.name}: chunk não encontrado em dist/assets`);
    failed = true;
    continue;
  }
  const kb = gzipSync(readFileSync(path.join(ASSETS, file))).length / 1024;
  const ok = kb <= budget.maxKb;
  failed ||= !ok;
  console.log(
    `${ok ? '✓' : '✗'} ${budget.name}: ${kb.toFixed(1)} KB gzip (limite ${budget.maxKb} KB) — ${file}`,
  );
}
process.exit(failed ? 1 : 0);
