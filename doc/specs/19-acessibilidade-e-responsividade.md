# SPEC-19 — Acessibilidade e responsividade

> Depende de: 10–18 · Desbloqueia: 20, 21

## Objetivo

Passada transversal depois que todas as telas existem: garantir os itens obrigatórios do §8 em todas as rotas e larguras (390, 768, 1440), corrigir lacunas e documentar ajustes em relação ao Figma. Cada spec anterior já nasce acessível; esta spec audita, completa e trava regressões.

## Checklist por tela

Aplicar em Início, Detalhe, Carrinho, Pagamento, Pedido, Login, Cadastro, Perfil, Carteiras, Favoritos, 404:

| Item (§8) | Verificação |
| --- | --- |
| Teclado e foco visível | Todo interativo alcançável por Tab na ordem visual; `focus-visible:ring-2 ring-ring ring-offset-background`; nada com `outline: none` sem substituto |
| Foco em diálogos e drawers | `AuthDialog`, `OrderReviewDialog`, recibo, zoom da galeria, `Sheet` de filtros, `AlertDialog`: foco inicial definido, preso, Esc fecha, retorno ao gatilho |
| Semântica | Landmarks (`header`, `nav` com `aria-label`, `main`, `footer`); um `h1` por página; hierarquia de headings; tabelas com `th`/`caption`; listas como `ul` |
| Labels e erros | Todo campo com `label`; `aria-required`; erro com `aria-describedby` e `aria-invalid`; resumo de erros no topo em formulários longos |
| Texto alternativo | Arte do NFT: `alt="Arte do NFT Emerald Ape #042"`; imagens decorativas `alt=""`; ícones-botão com `aria-label` |
| Contraste e estado sem cor | Pares da SPEC-02; estados (ativo, esgotado, erro, favoritado, selecionada, preço alterado) com texto ou ícone além da cor |
| Feedback acessível | Mutations e tempo real anunciados via `LiveRegion` (`polite`; `assertive` só para erros que bloqueiam) |
| Overflow e zoom | Sem scroll horizontal em 320–1440; zoom 200% e reflow a 400% (1280 → 320 CSS px) sem perda de conteúdo; textos longos (nomes, endereços) com quebra/truncamento acessível |
| Movimento reduzido | Shimmer, carrossel autoplay, transições de diálogo e hover-scale desligados |
| Alvos de toque | ≥ 44px no mobile (stepper, lixeira, coração, indicadores) |

## Itens transversais a implementar/validar

- `LiveRegion` global com fila (evita anúncios sobrepostos) e `notify()` usando-a junto com `sonner`.
- Foco após navegação (SPEC-07) e após ações destrutivas (remover item → foco na próxima linha ou no título do carrinho).
- `lang="pt-BR"`; valores ETH com `aria-label` legível ("1,19 ETH" lido corretamente).
- Barras fixas mobile (detalhe, carrinho, pagamento) não cobrem foco nem conteúdo (`scroll-padding-bottom`).
- Tablet (768): header desktop compacto (busca vira ícone), filtros em `Sheet`, grades de 2–3 colunas, checkout em 1 coluna com resumo depois do formulário.

## Desvios do Figma por acessibilidade (consolidar no ARCHITECTURE.md)

| Desvio | Motivo |
| --- | --- |
| Cor de texto de erro `#FF5C6B` | contraste AA |
| Borda de input `#8A5A3C` | contraste 3:1 de componente |
| "Igual à carteira principal" como checkbox | é uma opção binária, não exclusiva |
| Lixeira no card mobile do carrinho | remoção precisa de alvo explícito (comentário #16) |
| Overlay 60% nos modais | separação visual e foco (comentário #58) |
| Itens fora do escopo com `aria-disabled` e explicação | evitar ação que aparenta sucesso |
| Campos do checkout reduzidos | campos sem função removidos (comentário #20) |

## Testes unitários

- `vitest-axe` em todos os testes de componente de `components/marketplace` (helper `expectNoA11yViolations(container)` em `src/test/`).
- `components/feedback/live-region.test.tsx`: fila anuncia mensagens em ordem; mensagens iguais seguidas são agrupadas; `assertive` só para erro.
- Storybook: `a11y.test: 'error'` já falha `test:stories` com violações.

## Testes E2E

`specs/11-teclado-e-formularios.spec.ts` (§9.11):

1. Fluxo de compra completo só com teclado (Tab/Shift+Tab/Enter/Espaço/setas) do catálogo ao recibo.
2. Foco preso e retorno em cada diálogo/drawer.
3. Formulários (cadastro, perfil, carteira, pagamento): submit vazio → foco no primeiro erro, mensagens associadas.

`specs/19-a11y-axe.spec.ts` com `@axe-core/playwright` (adicionar dependência): todas as rotas, nos 3 viewports (`@responsive`), sem violações `serious`/`critical`; verificação de `document.documentElement.scrollWidth <= innerWidth` em cada página; teste de zoom com viewport 320 (equivalente a 400%).

## Critérios de aceite

- [ ] Zero violações sérias/críticas do axe em todas as rotas e viewports.
- [ ] Sem overflow horizontal em 320, 390, 768, 1440.
- [ ] Desvios documentados.
