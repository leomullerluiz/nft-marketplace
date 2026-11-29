# Lighthouse — 2026-11-29

Build de demonstração (`npm run build:demo`, o mesmo do deploy: MSW, imagens e fontes reais), servido por `vite preview`. 3 medições por página e perfil; valores são a **mediana**. Metas: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90; LCP < 2,5 s, CLS < 0,1, TBT < 200 ms.

## Medianas

| Perfil | Página | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT | FCP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| mobile | `/` | 96 ✅ | 100 ✅ | 100 ✅ | 100 ✅ | 2.19 s ✅ | 0.007 ✅ | 3 ms ✅ | 2.19 s |
| mobile | `/nft/emerald-ape-042` | 92 ✅ | 100 ✅ | 100 ✅ | 100 ✅ | 3.38 s ⚠️ | 0.000 ✅ | 18 ms ✅ | 0.75 s |
| desktop | `/` | 100 ✅ | 100 ✅ | 100 ✅ | 100 ✅ | 0.51 s ✅ | 0.013 ✅ | 0 ms ✅ | 0.51 s |
| desktop | `/nft/emerald-ape-042` | 100 ✅ | 100 ✅ | 100 ✅ | 100 ✅ | 0.74 s ✅ | 0.000 ✅ | 0 ms ✅ | 0.20 s |

## Asserções do LHCI

- mobile: todas as metas atingidas.
- desktop: todas as metas atingidas.

## Ambiente

- Data: 2026-11-29T16:56:40.245Z
- Commit: `edb8c0f` (com alterações locais não commitadas)
- Lighthouse 13.6.0 · @lhci/cli 0.16.1 · Node v26.13.1
- Chrome: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.0.0 Safari/537.36
- Sistema: Darwin 25.6.0 (arm64) · CPU: Apple M5 × 10 · benchmarkIndex 4358
- Carga da máquina (load average de 1 min): 4.10 antes, 2.34 depois (com outras tarefas no início)
- Throttling mobile: mobile, simulate: RTT 150 ms, 1638 kbps, CPU 4x; tela 412×823
- Throttling desktop: desktop, simulate: RTT 40 ms, 10240 kbps, CPU 1x; tela 1350×940

## Relatórios

- mobile: `reports/lighthouse/2026-11-29/mobile/` (HTML e JSON de cada medição; `manifest.json` lista as execuções)
- desktop: `reports/lighthouse/2026-11-29/desktop/` (HTML e JSON de cada medição; `manifest.json` lista as execuções)

## Análise

### Antes × depois (medianas)

| Perfil  | Página                 | Antes: Perf / A11y / BP / SEO · LCP · CLS | Depois           |
| ------- | ---------------------- | ----------------------------------------- | ---------------- |
| mobile  | `/`                    | 95 / 100 / 100 / 66 · 2,38 s · 0,007      | ver tabela acima |
| mobile  | `/nft/emerald-ape-042` | 86 / 100 / 100 / 66 · 4,13 s · 0,000      | ver tabela acima |
| desktop | `/`                    | 100 / 100 / 100 / 66 · 0,57 s · 0,013     | ver tabela acima |
| desktop | `/nft/emerald-ape-042` | 93 / 100 / 100 / 66 · 0,89 s · 0,157      | ver tabela acima |

"Antes" é a primeira medição desta spec (1 execução por página/perfil, mesmo build e máquina).

### Causas encontradas e o que foi feito

| Achado (medido)                                                           | Causa                                                                                                                                                                             | Ação                                                                                                                                                                                                       |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SEO 66 em todas as páginas                                                | Só a auditoria `is-crawlable`: `robots.txt` com `Disallow: /`                                                                                                                     | `robots.txt` libera o catálogo e o detalhe e bloqueia conta, pagamento e pedidos (que já têm `noindex`)                                                                                                    |
| CLS 0,157 no detalhe (desktop)                                            | O rodapé ficava visível no fim da tela durante o skeleton e "pulava" quando o conteúdo (mais alto) chegava                                                                        | `<main>` com altura mínima de uma tela: o rodapé começa abaixo da dobra                                                                                                                                    |
| LCP do detalhe: conteúdo pronto em ~400 ms, pintado só em ~900 ms (trace) | A rota mostra o skeleton aos 300 ms e o router o mantém por no mínimo 500 ms (`pendingMinMs` padrão)                                                                              | `pendingMinMs: 0` no detalhe: LCP observado caiu de ~900 para ~440 ms                                                                                                                                      |
| O render esperava o MSW                                                   | `main.tsx` aguardava `startMocks()` (download do chunk + registro do Service Worker) antes do primeiro render                                                                     | Render imediato; requisições HTTP e o socket aguardam uma porta de inicialização (`lib/startup-gate.ts`), só aberta quando os mocks estão prontos                                                          |
| Chunk do MSW baixava só depois do bundle principal executar               | `import()` dinâmico descoberto tarde                                                                                                                                              | `<link rel="modulepreload">` do chunk do MSW nos builds com mocks (plugin `preloadMocks`)                                                                                                                  |
| Chunk do MSW com 160 KB gzip                                              | `tldts` (lista completa de sufixos públicos, ~110 KB gzip) trazido pelo `tough-cookie`, que o MSW usa para emular cookies; a Kurio não usa cookies                                | Alias de `tldts` para `src/mocks/vendor/tldts-lite.ts` (`getDomain` aproximado): chunk do MSW em 47 KB gzip                                                                                                |
| Bundle principal com 251 KB gzip                                          | Barris (`index.ts`) importados por guards de rota e pelo shell arrastavam módulos inteiros (checkout, pedidos, catálogo); diálogo de login (e `react-hook-form`) sempre no bundle | `"sideEffects"` no `package.json` (só CSS, fontes, `main.tsx`, mocks e testes têm efeito ao importar), imports específicos nos arquivos de rota e diálogo de login sob demanda (`React.lazy`): 202 KB gzip |

Nenhuma funcionalidade foi removida e a auditoria roda com o build de demonstração do deploy (MSW, latência simulada variável, painel de mocks, imagens e fontes reais).

### Desvio restante: LCP do detalhe no mobile acima de 2,5 s

A Performance do detalhe no mobile passou da meta (≥ 90), mas o LCP simulado continua acima de 2,5 s. O LCP é o texto da descrição do NFT, que depende dos dados. No perfil mobile simulado (4G lento: 150 ms de RTT, ~1,6 Mbps, CPU 4x), a cadeia até ele é:

1. HTML → bundle principal (202 KB gzip) e chunk do MSW (47 KB gzip), em paralelo;
2. registro do Service Worker do MSW (porta de inicialização);
3. `GET /api/nfts/emerald-ape-042`, com a **latência simulada da demo** (`VITE_MOCK_LATENCY=variable`: 150 a 400 ms por requisição, para os skeletons e estados de carregamento serem vistos);
4. render do detalhe.

As etapas 2 e 3 são custo da simulação no navegador: com um backend real, não há Service Worker nem chunk do MSW e a latência é a do servidor. Na medição sem throttling (navegador local), o LCP observado do detalhe é ~440 ms.

### Como reproduzir

- `npm run lighthouse`: build de demonstração + os dois perfis (2 páginas × 3 medições), relatórios em `reports/lighthouse/<data>/` e este resumo.
- `npm run analyze`: mapa do bundle (`reports/bundle/stats.html`, tamanhos gzip e brotli).
- `npm run budget` (depois de `vite build --mode demo`): orçamento do bundle inicial; roda no CI.
