# SPEC-21 — Performance e Lighthouse

> Depende de: 10, 11, 19 · Desbloqueia: 22

## Objetivo

Auditar Início e Detalhe do NFT com Lighthouse em perfis mobile e desktop, no build otimizado com o cenário padrão dos mocks, 3 medições por página/perfil, mediana por categoria, LCP/CLS/TBT registrados, relatórios HTML/JSON versionados e análise das causas de qualquer resultado abaixo da meta (§10).

| Categoria | Meta |
| --- | ---: |
| Performance | ≥ 90 |
| Accessibility | ≥ 95 |
| Best Practices | ≥ 95 |
| SEO | ≥ 90 |

## Configuração versionada

```text
lighthouse/
  lighthouserc.mobile.cjs
  lighthouserc.desktop.cjs
scripts/
  lighthouse.mjs           roda os dois perfis, extrai medianas e gera o resumo
reports/lighthouse/
  <data>/mobile/*.html|json
  <data>/desktop/*.html|json
  summary.md               tabela de medianas + LCP/CLS/TBT + ambiente
```

```js
// lighthouserc.mobile.cjs
module.exports = {
  ci: {
    collect: {
      startServerCommand: 'npm run build:demo && npm run preview',
      startServerReadyPattern: 'Local',
      url: ['http://localhost:4173/', 'http://localhost:4173/nft/emerald-ape-042'],
      numberOfRuns: 3,
      settings: {
        formFactor: 'mobile',               // preset padrão (Moto G Power, 4G lento, CPU 4x)
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      },
    },
    assert: { assertions: {
      'categories:performance': ['warn', { minScore: 0.9, aggregationMethod: 'median-run' }],
      'categories:accessibility': ['error', { minScore: 0.95, aggregationMethod: 'median-run' }],
      'categories:best-practices': ['error', { minScore: 0.95, aggregationMethod: 'median-run' }],
      'categories:seo': ['error', { minScore: 0.9, aggregationMethod: 'median-run' }],
    } },
    upload: { target: 'filesystem', outputDir: 'reports/lighthouse/latest/mobile' },
  },
};
```

O perfil desktop usa `preset: 'desktop'`. O script `lighthouse.mjs` calcula a mediana de cada categoria e de LCP, CLS e TBT a partir dos JSON e escreve `summary.md` com: versões (`lighthouse`, `@lhci/cli`, Chrome, Node), sistema operacional, CPU, se a máquina estava ociosa, throttling usado, commit avaliado e data.

A auditoria roda **com** MSW, imagens, fontes e funcionalidades reais da entrega (sem flags especiais para melhorar nota).

## Otimizações planejadas (implementar e medir)

| Área | Ação | Métrica alvo |
| --- | --- | --- |
| Inicialização do MSW | `startMocks` em chunk separado; registrar o worker em paralelo ao download do bundle da rota; HTML com shell estático (header + skeleton do hero com dimensões) para pintar antes do JS | FCP/LCP |
| LCP (Início) | Título do hero é texto (LCP provável): fonte 700 pré-carregada; se a arte for o LCP, `<img fetchpriority="high">` com `srcset` WebP/AVIF e `width/height` | LCP < 2.5s mobile |
| LCP (Detalhe) | Arte principal com `fetchpriority="high"`; `preload` dinâmico via `head` da rota | LCP |
| JS | `autoCodeSplitting` do router; Storybook/devtools/painel de mocks fora do bundle (import dinâmico condicionado); Radix e Embla só nas rotas que usam; analisar com `rollup-plugin-visualizer` | TBT < 200ms |
| CLS | Skeletons com dimensões reais; `aspect-ratio` nas imagens; `font-display: swap` com fallback `size-adjust` para Roboto Mono | CLS < 0.1 |
| Imagens abaixo da dobra | `loading="lazy"`, `decoding="async"` | bytes |
| Cache | Assets com hash e `Cache-Control: immutable` (Vercel); fontes locais | repetição |
| SEO | `title`/description por rota, `lang`, `robots.txt`, links rastreáveis (`<a href>`), `meta viewport` | SEO |
| Best Practices | Sem erros no console (MSW com `quiet: true` no demo), sem bibliotecas vulneráveis, imagens com proporção correta | BP |

## Análise esperada

Se Performance mobile ficar abaixo de 90, registrar no `summary.md` a causa medida, por exemplo: tempo de registro do Service Worker do MSW antes da primeira requisição (custo inerente à simulação no navegador, ausente com backend real), com o tempo medido no trace e o que foi feito para mitigar. Nunca remover funcionalidades para subir a nota.

## Testes unitários

Não se aplica. Opcional: teste de orçamento de bundle (script que falha se o chunk da rota `/` passar de X KB gzip), executado no CI.

## Critérios de aceite

- [ ] `npm run lighthouse` gera relatórios HTML/JSON dos 2 perfis × 2 páginas × 3 medições.
- [ ] `summary.md` com medianas, LCP/CLS/TBT, versões e ambiente.
- [ ] Metas atingidas ou desvios justificados com causa identificada.
