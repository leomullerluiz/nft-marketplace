# SPEC-20 — Regressão visual e matriz de testes

> Depende de: 08–19 · Desbloqueia: 22

## Objetivo

Fechar a cobertura de testes: regressão visual com baselines versionadas das telas exigidas (§9), conferência dos 12 cenários E2E e das metas de cobertura unitária.

## Regressão visual

Telas obrigatórias: Início, Detalhe, Carrinho, Pagamento. Recomendado incluir: Login (dialog), Recibo confirmado, Perfil, Carteiras, 404.

```ts
// tests/e2e/visual/home.visual.spec.ts
test('@visual início', async ({ page, mocks }) => {
  await page.clock.install({ time: new Date('2026-07-29T12:00:00-03:00') });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page).toHaveScreenshot('home.png', {
    fullPage: true,
    mask: [page.getByTestId('mock-panel')],
  });
});
```

Regras de estabilidade:

- Cenário `default` com `VITE_MOCK_LATENCY=fixed` e semente fixa; relógio instalado (datas fixas no recibo).
- Fontes locais e `document.fonts.ready`; `animations: 'disabled'`; `reducedMotion: 'reduce'`; carrossel no slide 1.
- Imagens com `width/height` e aguardadas (`img.decode()`) antes do screenshot.
- Baselines geradas e comparadas **no container oficial do Playwright** (`mcr.microsoft.com/playwright:<versão do lockfile>`) para evitar diferença de renderização macOS × Linux. Script: `npm run test:visual:docker` / `test:visual:update:docker`.
- Baselines em `tests/e2e/__screenshots__/{projeto}/…`, versionadas no git; projetos `chromium-desktop` e `chromium-mobile`.
- Atualização de baseline só em PR que muda visual intencionalmente, com o diff revisado.

## Matriz dos 12 cenários do §9

| # | Cenário | Arquivo | Specs |
| --- | --- | --- | --- |
| 1 | Busca, filtros, ordenação, paginação, histórico | `01-catalogo.spec.ts` | 10 |
| 2 | Acesso direto ao detalhe e inexistente | `02-detalhe.spec.ts` | 11 |
| 3 | Cadastro, login, expiração, logout, troca de usuário | `03-sessao.spec.ts` | 09 |
| 4 | Favoritos com falha e recuperação | `04-favoritos.spec.ts` | 12 |
| 5 | Carrinho, quantidades, remoção, cupom, refresh/login | `05-carrinho.spec.ts` | 13 |
| 6 | Compra completa até o recibo | `06-compra-completa.spec.ts` | 17, 18 |
| 7 | Falha de pagamento, clique repetido, timeout | `07-falhas-pagamento.spec.ts` | 18 |
| 8 | Perfil, avatar, senha, carteiras com erros | `08-conta.spec.ts` | 14, 15 |
| 9 | Preço/disponibilidade via Socket.IO no checkout | `09-tempo-real-checkout.spec.ts` | 16, 17 |
| 10 | Eventos duplicados/antigos, desconexão, pedido pendente | `10-eventos.spec.ts` | 16, 18 |
| 11 | Teclado, foco de diálogos, validação | `11-teclado-e-formularios.spec.ts` | 19 |
| 12 | Skeletons, falha e nova tentativa | `12-skeletons.spec.ts` | 10, 11, 13 |

Fluxos principais (1, 2, 5, 6, 9) rodam em `chromium-desktop` e `chromium-mobile`. Itens 12: completar com detalhe (`slow` → skeleton do painel) e resumo do carrinho (`slow` → skeleton do `OrderSummary`).

## Matriz de testes unitários

| Pasta | Principais arquivos | Meta |
| --- | --- | --- |
| `lib/` | `eth`, `format`, `address`, `safe-redirect`, `storage` | ≥ 90% |
| `contracts/` | schemas + fixtures | ≥ 90% |
| `realtime/` | `dedupe`, `version-guard`, `event-router`, `socket-client` | ≥ 90% |
| `mocks/db`, `mocks/scenarios` | `pricing`, `carts`, `idempotency`, `checkout`, `password`, `runtime` | ≥ 85% |
| `services/` | `errors`, `interceptors`, serviços | ≥ 80% |
| `facades/` | uma suíte por facade + `*.events` | ≥ 80% |
| `components/marketplace` | componentes com lógica | ≥ 70% |
| Stories | todas via `test:stories` | 100% renderizam |

Configurar thresholds por pasta em `vitest.config.ts` (`coverage.thresholds['src/lib/**']` etc.).

## Entregáveis

- Specs visuais e baselines.
- `tests/README.md` com: como rodar cada suíte, como atualizar baselines, como depurar com trace (`npx playwright show-trace`), mapa da matriz acima.
- Relatórios: `playwright-report/` (HTML) e `coverage/` gerados no CI como artefatos.

## Critérios de aceite

- [ ] 12 cenários implementados e passando nos dois projetos.
- [ ] Baselines versionadas de Início, Detalhe, Carrinho e Pagamento (desktop e mobile).
- [ ] `npm run test:coverage` passa com os thresholds por pasta.

## Notas de implementação (29/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Specs visuais | `tests/e2e/visual/core.visual.spec.ts` (Início, Detalhe, Carrinho, Pagamento) e `extras.visual.spec.ts` (Login, Recibo confirmado, Perfil, Carteiras, 404); estabilidade em `stable.ts` (relógio fixo, `document.fonts.ready`, imagens forçadas a carregar e decodificadas, sem `aria-busy` na tela, animações e cursor desligados) | 18 baselines (desktop e mobile) |
| Baselines no container | `scripts/visual-docker.sh` lê a versão do `@playwright/test` no lockfile e roda em `mcr.microsoft.com/playwright:v<versão>-noble`, com `node_modules` do Linux num volume próprio (`kurio-visual-node-modules`); `npm run test:visual:docker` / `test:visual:update:docker` | Renderização igual em qualquer máquina e no CI |
| `@visual` fora do E2E comum | Só roda com `VISUAL=1` (scripts `test:visual*`); o `npm run test:e2e` o exclui | Baselines Linux falhariam no macOS |
| CI | Job `visual` no mesmo container (diff publicado como artefato em falha); o job `checks` já publicava `playwright-report/` e `coverage/` | Entregável |
| Estabilidade conferida | 54 comparações locais (3 repetições) e 36 no container (2 rodadas), sem diferença | Critério da spec |
| Matriz | 06 (compra completa) e 09 (preço e esgotado na revisão) passam a rodar também no mobile; 12 ganhou detalhe (`slow` → skeleton do painel) e resumo do carrinho (`slow` → skeleton do `OrderSummary`) | Fluxos 1, 2, 5, 6 e 9 nos dois projetos |
| Cobertura | Metas novas: `src/realtime/**` ≥ 90 e `src/components/marketplace/**` ≥ 70 (linhas e branches); testes de `connection-state` e dos caminhos de `socket-client` (sem rede, recusa, `start` repetido, parar durante o carregamento, versão do REST) | `realtime` estava em 79% de branches; agora 95% |
| `tests/README.md` | Como rodar cada suíte, depurar com trace, atualizar baselines e a matriz | Entregável |

### Defeitos encontrados pela regressão visual e pela matriz

| Defeito | Correção |
| --- | --- |
| Botões com conteúdo de altura variável (ex.: "Dados do colecionador") vazavam no mobile: a altura fixa de 44 px da SPEC-19 vencia o `h-auto` | Mobile usa altura **mínima** (`max-md:min-h-11`) |
| Título "Pagamento com carteira" cortado no Linux (fonte um pouco mais larga) | Título da barra mobile quebra em até 2 linhas |
| Nome da carteira cortado ("Princip…") pelo "Selecionada" | Nome e estado quebram linha em vez de truncar |
| Aviso "A disponibilidade de … mudou" logo depois da compra (a própria reserva de estoque gera `nft.updated` enquanto o item ainda está no carrinho) | Aviso de disponibilidade só quando o estoque fica **abaixo** da quantidade no carrinho |
| Esc às vezes não fechava "Transação simulada" aberta sobre o recibo (1 em ~12 sob carga; diálogos Radix empilhados) | No desktop, "Ver no Etherscan" troca o conteúdo do diálogo do recibo pela transação ("Voltar ao recibo"; Esc volta ao recibo, foco no título e depois no botão). No mobile, o recibo é página e a transação abre em diálogo único |
