#!/usr/bin/env node
/**
 * Auditoria Lighthouse (SPEC-21): build de demonstração, perfis mobile e
 * desktop, 2 páginas × 3 medições, medianas por categoria e de LCP/CLS/TBT.
 *
 *   npm run lighthouse              # build + os dois perfis
 *   npm run lighthouse -- --skip-build
 *
 * Saída:
 *   reports/lighthouse/<data>/<perfil>/*.html|json   (versionados)
 *   reports/lighthouse/<data>/summary.md
 *   reports/lighthouse/summary.md                     (cópia do último)
 * A análise das causas (texto) fica em lighthouse/analysis.md e entra no resumo.
 */
import { execSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PROFILES = ['mobile', 'desktop'];
const CATEGORIES = [
  ['performance', 'Performance', 90],
  ['accessibility', 'Accessibility', 95],
  ['best-practices', 'Best Practices', 95],
  ['seo', 'SEO', 90],
];
const METRICS = [
  ['largest-contentful-paint', 'LCP', (v) => `${(v / 1000).toFixed(2)} s`, 2500],
  ['cumulative-layout-shift', 'CLS', (v) => v.toFixed(3), 0.1],
  ['total-blocking-time', 'TBT', (v) => `${Math.round(v)} ms`, 200],
  ['first-contentful-paint', 'FCP', (v) => `${(v / 1000).toFixed(2)} s`, null],
];

const run = (command) => execSync(command, { cwd: ROOT, stdio: 'inherit' });
const capture = (command) => execSync(command, { cwd: ROOT, encoding: 'utf8' }).trim();
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};
const loadAverage = () => os.loadavg()[0];

const args = new Set(process.argv.slice(2));
const date = new Date().toISOString().slice(0, 10);
const outDir = path.join(ROOT, 'reports/lighthouse', date);
const loadBefore = loadAverage();

if (!args.has('--skip-build')) run('npm run build:demo');

const assertions = {};
for (const profile of PROFILES) {
  const config = `lighthouse/lighthouserc.${profile}.cjs`;
  rmSync(path.join(ROOT, '.lighthouseci'), { recursive: true, force: true });
  rmSync(path.join(ROOT, 'reports/lighthouse/latest', profile), { recursive: true, force: true });
  run(`npx lhci collect --config=${config}`);
  run(`npx lhci upload --config=${config}`);
  // Assert por último: falha de meta não impede salvar os relatórios.
  const assert = spawnSync('npx', ['lhci', 'assert', `--config=${config}`], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assertions[profile] = assert.status === 0 ? 'ok' : (assert.stdout + assert.stderr).trim();
  const target = path.join(outDir, profile);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  cpSync(path.join(ROOT, 'reports/lighthouse/latest', profile), target, { recursive: true });
}

// Medianas por página e perfil, a partir dos JSON de cada medição.
const rows = [];
let environment = null;
for (const profile of PROFILES) {
  const manifest = JSON.parse(readFileSync(path.join(outDir, profile, 'manifest.json'), 'utf8'));
  const byUrl = new Map();
  for (const entry of manifest) {
    const lhr = JSON.parse(
      readFileSync(path.join(outDir, profile, path.basename(entry.jsonPath)), 'utf8'),
    );
    environment ??= lhr;
    const list = byUrl.get(lhr.finalDisplayedUrl ?? entry.url) ?? [];
    list.push(lhr);
    byUrl.set(lhr.finalDisplayedUrl ?? entry.url, list);
  }
  for (const [url, lhrs] of byUrl) {
    rows.push({
      profile,
      page: new URL(url).pathname,
      runs: lhrs.length,
      scores: Object.fromEntries(
        CATEGORIES.map(([id]) => [
          id,
          median(lhrs.map((lhr) => Math.round(lhr.categories[id].score * 100))),
        ]),
      ),
      metrics: Object.fromEntries(
        METRICS.map(([id]) => [id, median(lhrs.map((lhr) => lhr.audits[id].numericValue))]),
      ),
      throttling: lhrs[0].configSettings,
    });
  }
}

const mark = (value, goal, higherIsBetter = true) =>
  goal === null ? '' : (higherIsBetter ? value >= goal : value <= goal) ? ' ✅' : ' ⚠️';
const version = (pkg) =>
  JSON.parse(readFileSync(path.join(ROOT, 'node_modules', pkg, 'package.json'), 'utf8')).version;
const commit = capture('git rev-parse --short HEAD');
const dirty = capture('git status --porcelain').length > 0;
const cpus = os.cpus();
const loadAfter = loadAverage();
const throttlingOf = (profile) => {
  const settings = rows.find((row) => row.profile === profile).throttling;
  const t = settings.throttling;
  return `${settings.formFactor}, ${settings.throttlingMethod}: RTT ${t.rttMs} ms, ${Math.round(t.throughputKbps)} kbps, CPU ${t.cpuSlowdownMultiplier}x; tela ${settings.screenEmulation.width}×${settings.screenEmulation.height}`;
};

const lines = [
  `# Lighthouse — ${date}`,
  '',
  'Build de demonstração (`npm run build:demo`, o mesmo do deploy: MSW, imagens e fontes reais), servido por `vite preview`. 3 medições por página e perfil; valores são a **mediana**. Metas: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90; LCP < 2,5 s, CLS < 0,1, TBT < 200 ms.',
  '',
  '## Medianas',
  '',
  `| Perfil | Página | ${CATEGORIES.map(([, label]) => label).join(' | ')} | ${METRICS.map(([, label]) => label).join(' | ')} |`,
  `| --- | --- | ${CATEGORIES.map(() => '---:').join(' | ')} | ${METRICS.map(() => '---:').join(' | ')} |`,
  ...rows.map(
    (row) =>
      `| ${row.profile} | \`${row.page}\` | ${CATEGORIES.map(([id, , goal]) => `${row.scores[id]}${mark(row.scores[id], goal)}`).join(' | ')} | ${METRICS.map(([id, , format, goal]) => `${format(row.metrics[id])}${mark(row.metrics[id], goal, false)}`).join(' | ')} |`,
  ),
  '',
  '## Asserções do LHCI',
  '',
  ...PROFILES.map((profile) =>
    assertions[profile] === 'ok'
      ? `- ${profile}: todas as metas atingidas.`
      : `- ${profile}:\n\n\`\`\`text\n${assertions[profile]}\n\`\`\``,
  ),
  '',
  '## Ambiente',
  '',
  `- Data: ${new Date().toISOString()}`,
  `- Commit: \`${commit}\`${dirty ? ' (com alterações locais não commitadas)' : ''}`,
  `- Lighthouse ${environment.lighthouseVersion} · @lhci/cli ${version('@lhci/cli')} · Node ${process.version}`,
  `- Chrome: ${environment.environment.hostUserAgent}`,
  `- Sistema: ${os.type()} ${os.release()} (${os.arch()}) · CPU: ${cpus[0]?.model ?? '?'} × ${cpus.length} · benchmarkIndex ${Math.round(environment.environment.benchmarkIndex)}`,
  `- Carga da máquina (load average de 1 min): ${loadBefore.toFixed(2)} antes, ${loadAfter.toFixed(2)} depois (${loadBefore < cpus.length * 0.25 ? 'ociosa' : 'com outras tarefas'} no início)`,
  ...PROFILES.map((profile) => `- Throttling ${profile}: ${throttlingOf(profile)}`),
  '',
  '## Relatórios',
  '',
  ...PROFILES.map(
    (profile) =>
      `- ${profile}: \`reports/lighthouse/${date}/${profile}/\` (HTML e JSON de cada medição; \`manifest.json\` lista as execuções)`,
  ),
  '',
];

const analysis = path.join(ROOT, 'lighthouse/analysis.md');
if (existsSync(analysis)) lines.push(readFileSync(analysis, 'utf8').trim(), '');

const summary = lines.join('\n');
writeFileSync(path.join(outDir, 'summary.md'), summary);
writeFileSync(path.join(ROOT, 'reports/lighthouse/summary.md'), summary);
console.log(`\nResumo: reports/lighthouse/${date}/summary.md`);
for (const row of rows) {
  console.log(
    `${row.profile.padEnd(8)} ${row.page.padEnd(24)} ${CATEGORIES.map(([id]) => row.scores[id]).join(' / ')}  LCP ${(row.metrics['largest-contentful-paint'] / 1000).toFixed(2)}s CLS ${row.metrics['cumulative-layout-shift'].toFixed(3)} TBT ${Math.round(row.metrics['total-blocking-time'])}ms`,
  );
}
