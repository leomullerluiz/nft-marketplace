# SPEC-22 — Deploy e documentação

> Depende de: todas · Fecha a entrega (§12)

## Objetivo

Deploy público obrigatório com mocks e tempo real funcionando, acesso direto/refresh de rotas, e a documentação exigida: README, ARCHITECTURE.md, contratos REST e eventos. O primeiro deploy já aconteceu na SPEC-07; aqui ele é finalizado e verificado.

## Deploy (Vercel)

`vercel.json`:

```json
{
  "buildCommand": "npm run build:demo",
  "outputDirectory": "dist",
  "rewrites": [{ "source": "/((?!assets/|mockServiceWorker\\.js|favicon\\.ico|robots\\.txt).*)", "destination": "/index.html" }],
  "headers": [
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
    { "source": "/mockServiceWorker.js", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] }
  ]
}
```

- Variáveis de ambiente do projeto Vercel iguais ao `.env.demo` (nenhum segredo).
- Storybook publicado junto (opcional, recomendado): `build-storybook` para `dist/storybook` ou projeto Vercel separado; link no README.
- Checklist pós-deploy (manual e com `npx playwright test --project=chromium-desktop -g @smoke` apontando `BASE_URL` para a URL pública): refresh em `/nft/emerald-ape-042`, `/carrinho`, `/checkout/pagamento` (redireciona para login), 404; compra completa; evento via painel de mocks chega pelo socket.

## README.md (substitui o atual do template)

Seções obrigatórias:

1. Visão geral e links (deploy, Storybook, repositório).
2. Requisitos (Node, npm) e setup a partir de checkout limpo (`npm ci`, `npx playwright install chromium`).
3. Variáveis de ambiente (tabela da SPEC-01).
4. Credenciais fictícias (`ana@kurio.dev` / `Kurio@2026`, `bruno@kurio.dev` / `Kurio@2026`) e cupons (`KURIO10`, `GENESIS5`, `EXPIRADO`).
5. Comandos: dev com mocks, build, build:demo, preview, typecheck, lint, test:unit, test:coverage, test:stories, test:e2e, test:visual, storybook, lighthouse.
6. Cenários: lista da SPEC-06, como selecionar (URL `?__scenario=`, painel, `window.__kurioMocks`, env) e resetar.
7. Como reproduzir cada fluxo de falha (passo a passo curto por cenário: timeout de pedido, pagamento recusado, preço alterado no checkout, sessão expirada, socket desconectado com pedido pendente…).
8. Estrutura de pastas e padrão Facade (resumo da SPEC-00 com link para ARCHITECTURE.md).

## ARCHITECTURE.md

1. Camadas e padrão Facade (diagrama da SPEC-00, regras de import, exemplo).
2. Contratos tipados (zod compartilhado entre cliente e mocks).
3. Política de sessão (token, expiração, limpeza, multi-aba, trade-off `localStorage`).
4. Estado do carrinho (servidor simulado, `X-Cart-Token`, merge, cotação como fonte de totais, precisão decimal).
5. Estratégia de cache, retries e sincronização (tabela da SPEC-05, otimismo em favoritos/quantidade, invalidações).
6. Tempo real: transporte (`socket.io-client` + `@mswjs/socket.io-binding` sobre WebSocket interceptado), envelope de eventos, dedupe, versão, reconexão e reconciliação com REST, isolamento por sessão, **limitações do ambiente de mocks** (SPEC-06 §4).
7. Pedidos: idempotência, estados, recuperação.
8. Mocks: banco, persistência, cenários, determinismo, reset.
9. Testes: pirâmide (unitário, stories, E2E, visual), metas de cobertura.
10. Decisões de UX e desvios do Figma (tabelas das SPEC-02, 17 e 19; itens fora do escopo; função do botão central da nav mobile; ordenação dos filtros).
11. Limitações conhecidas e próximos passos.

## `docs/`

- `docs/contracts.md`: cada endpoint com método, rota, headers, corpo, respostas de sucesso e erros (tabela da SPEC-04), exemplos JSON. Gerar a partir dos schemas zod se possível (`zod-to-json-schema`), senão manter à mão com teste que verifica que todo handler está documentado.
- `docs/events.md`: envelope, `nft.updated`, `order.updated`, audiência, garantias e não-garantias (ordem, duplicatas), exemplos.

## Entrega final (checklist §12)

- [ ] Repositório com código, lockfile, assets, mocks, fixtures, testes, baselines e config do Lighthouse.
- [ ] URL pública funcionando com mocks e tempo real; refresh/acesso direto ok.
- [ ] README e ARCHITECTURE.md completos; `docs/contracts.md` e `docs/events.md`.
- [ ] Execução a partir de checkout limpo sem serviços privados (validar em uma pasta nova: `git clone` → `npm ci` → `npm run test:unit` → `npm run test:e2e`).

## Notas de implementação (29/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| README | Reescrito: links, **login e senha de teste** logo no início, setup, variáveis, comandos, telas, cenários (console, URL, painel, env) e reset, 18 fluxos de falha passo a passo, estrutura e Facade, deploy | Seções obrigatórias |
| ARCHITECTURE.md | 11 seções, consolidando as specs: camadas e fronteiras, contratos, sessão, carrinho e cotação, cache, tempo real (com as limitações dos mocks), pedidos, mocks, testes, decisões de UX e desvios do Figma (SPEC-02, 17, 19 e os pontos em aberto do descritivo), limitações e próximos passos | Inclui os desvios que as specs 17, 19 e 21 deixaram para cá |
| `docs/contracts.md` | Escrito à mão a partir dos handlers e schemas (35 endpoints + API de controle), conferido contra o código; teste `src/mocks/handlers/contracts-doc.test.ts` falha se um endpoint dos handlers não estiver documentado | A spec aceita documento manual com teste de cobertura; os schemas têm `refine`/`transform` que o `zod-to-json-schema` não representa bem |
| `docs/events.md` | Envelope, `nft.updated`, `order.updated`, efeitos no app, garantias e não-garantias, controle | Como na spec |
| Storybook no deploy | `npm run build:deploy` = `build:demo` + Storybook em `dist/storybook`; `vercel.json` usa esse comando e exclui `storybook/` do rewrite SPA | Mesmo domínio: o Storybook usa o `mockServiceWorker.js` da raiz |
| Checklist pós-deploy | `00-smoke.spec.ts` com `@smoke`: Início, 404 com refresh, acesso direto e refresh em detalhe e carrinho, pagamento pedindo login, evento de preço pelo socket, compra completa até o recibo, login de teste e Storybook (só com `BASE_URL`) | Rodou contra o build de deploy servido localmente (`BASE_URL`): 7 de 7 |
| Checkout limpo | `git clone` em pasta nova (com as alterações desta spec aplicadas) → `npm ci` → `test:unit` (1.104) → `test:e2e` (201; 2 pulados: Storybook só no deploy) | Critério de entrega |
| Correção encontrada | E2E 06 no mobile: a checagem "algum carrinho com 1 linha" passava pelo carrinho do bruno (fixture) antes de o item do visitante chegar | Agora confere o carrinho de visitante |
| Deploy público | **Pendente**: o repositório não está ligado à Vercel (sem deploys no GitHub) e publicar exige a conta do projeto. Passos no README (importar o repositório; nenhuma variável obrigatória; rodar o `@smoke` com `BASE_URL`) | Ação do dono da conta |
