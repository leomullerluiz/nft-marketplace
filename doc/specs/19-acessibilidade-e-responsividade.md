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

## Notas de implementação (29/11/2026)

### Resultado da auditoria

- **axe** (`19-a11y-axe.spec.ts`, WCAG 2.1 A/AA): 11 rotas × 3 viewports, mais revisão do pedido, recibo, transação simulada, zoom da galeria e filtros em gaveta abertos, sem nenhuma violação, de qualquer gravidade. As stories (`a11y.test: 'error'`) e os testes de componente já travavam regressões; agora todo teste de `components/marketplace` passa pelo axe (`expectNoA11yViolations` em `src/test/a11y.ts`).
- **Reflow**: sem rolagem horizontal em 320, 390, 768 e 1440 em todas as rotas.
- **Tablet (768)**: o layout já atendia (busca vira ícone, filtros em `Sheet`, grade em 2 colunas, pagamento em 1 coluna com o resumo depois do formulário).
- **Movimento reduzido**: já atendido (CSS global, autoplay do hero desligado, zoom do card com `motion-reduce`).

### Correções e implementações

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Alvos de toque | Botões, ícones, abas, edições, campos e selects com 44 px no mobile (`max-md:` nos componentes base); pontos dos carrosséis com área de 44 px e o mesmo ponto visual; links de compartilhar e "Explorar" das promoções | Medição em 390 px achou coração 36, stepper 32, pontos 24 e botões 40. Restam só links dentro de texto ("Ler mais", e-mail do rodapé), exceção da WCAG |
| `LiveRegion` com fila | Uma mensagem por vez (1 s cada), em ordem; a mesma mensagem repetida enquanto a anterior está na vez é agrupada; `assertive` só para erro que bloqueia (nenhum uso no app além disso) | Anúncios seguidos se atropelavam. O teste ficou em `components/ui/live-region.test.tsx`, onde o componente já estava |
| Valores em ETH para leitores de tela | `EthAmount`: na tela "1.206 ETH" (como no Figma), para leitor de tela "1,206 ETH" (texto oculto). A `LiveRegion` também troca o ponto decimal por vírgula; o antes/depois da revisão tem a versão falada | Em pt-BR, "1.206" é lido como "mil duzentos e seis". `aria-label` num `span` sem papel é ignorado pelos leitores, por isso texto oculto |
| Foco após remover do carrinho | Vai para a próxima linha (ou a anterior); sem linhas, para o título "Carrinho de NFTs" | Como na spec |
| Barras fixas no mobile | `scroll-padding-bottom` quando há `[data-fixed-bar]` (navegação inferior, resumo do carrinho e do pagamento, compra do detalhe) | O elemento focado não fica atrás da barra |
| Gaveta (`vaul`) | `autoFocus` passa a ser `true` no `Drawer` compartilhado | O padrão do vaul (`false`) deixava o foco fora da gaveta, e o foco preso não funcionava (revisão no mobile) |
| Retorno de foco | `useReturnFocus` (`lib/use-return-focus.ts`) nos diálogos abertos por estado: revisão do pedido, transação simulada e remoção de carteira (com alvo de reserva quando quem abriu sumiu); zoom da galeria devolve ao "Ampliar imagem" | Sem `DialogTrigger`, o Radix não devolve o foco |
| Diálogos sobrepostos | "Transação simulada" é renderizada dentro do recibo quando ele está em diálogo | Diálogos irmãos abertos juntos não repassavam o Esc ao de cima |
| Validação dos formulários | Login, cadastro, perfil e senha validam no envio e revalidam a cada tecla (como carteira e pagamento) | Erro ao sair do campo empurrava o botão e o clique em "Salvar" se perdia (achado no E2E) |
| Resumo de erros | Pagamento (formulário longo): depois de tentar enviar, alerta no topo com cada erro como atalho para o campo | Item do checklist |
| Dependência | `@axe-core/playwright` (dev) | Pedido pela spec |

### Desvios do Figma (consolidar no ARCHITECTURE.md na SPEC-22)

| Desvio | Motivo |
| --- | --- |
| Cor de texto de erro `#FF5C6B` | Contraste AA |
| Borda de input `#8A5A3C` | Contraste 3:1 de componente |
| "Igual à carteira principal" como checkbox | Opção binária, não exclusiva |
| Lixeira no card mobile do carrinho | Remoção precisa de alvo explícito (comentário #16) |
| Overlay 60% nos modais | Separação visual e foco (comentário #58) |
| Itens fora do escopo com `aria-disabled` e explicação | Evitar ação que aparenta sucesso |
| Campos do checkout reduzidos | Campos sem função removidos (comentário #20) |
| Controles com 44 px no mobile | Alvo de toque (botões de 40 px e ícones de 32–36 px no Figma) |
| Valores em ETH lidos com vírgula | Leitores de tela em pt-BR; na tela continua o ponto do Figma |
| Validação no envio (não ao sair do campo) | O erro deslocava o botão e o clique se perdia |
