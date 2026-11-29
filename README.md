# Kurio — Marketplace de NFTs

Marketplace de NFTs com catálogo, detalhe, favoritos, carrinho, pagamento com carteira, pedidos e atualizações em tempo real. React 18 + TypeScript (estrito), TanStack Router e Query, Axios, Socket.IO, Tailwind CSS e shadcn/ui. **Não há backend**: a API REST e o servidor Socket.IO são simulados no navegador pelo MSW, com banco persistente, cenários de falha e uma API de controle, e o app segue contratos zod como se falasse com um servidor real.

## Links

|                 |                                                                                                             |
| --------------- | ----------------------------------------------------------------------------------------------------------- |
| Deploy (Vercel) | _URL pública: preencher após o primeiro deploy (ver [Deploy](#deploy))_                                     |
| Storybook       | mesmo domínio, em `/storybook/` (publicado junto do deploy); local: `npm run storybook`                     |
| Repositório     | https://github.com/leomullerluiz/nft-marketplace                                                            |
| Arquitetura     | [ARCHITECTURE.md](ARCHITECTURE.md)                                                                          |
| Contratos       | [docs/contracts.md](docs/contracts.md) (REST) e [docs/events.md](docs/events.md) (tempo real)               |
| Testes          | [tests/README.md](tests/README.md)                                                                          |
| Specs           | [doc/specs/](doc/specs/00-visao-geral-e-convencoes.md) (decisões de cada parte, com notas de implementação) |

## Login e senha de teste

| Usuário     | E-mail            | Senha        | Estado inicial                                                                         |
| ----------- | ----------------- | ------------ | -------------------------------------------------------------------------------------- |
| Ana Lima    | `ana@kurio.dev`   | `Kurio@2026` | Carteiras principal (MetaMask, Ethereum) e secundária (Coinbase, Polygon), 2 favoritos |
| Bruno Costa | `bruno@kurio.dev` | `Kurio@2026` | Sem carteiras, 1 item no carrinho                                                      |

- No cenário `signup-conflict`, o e-mail `novo@kurio.dev` aparece como já cadastrado.
- Senha trocada no perfil fica salva no banco simulado; "Resetar tudo" (painel Mocks) ou `__kurioMocks.reset()` volta à senha original.
- Cupons: `KURIO10` (10%), `GENESIS5` (0.05 ETH) e `EXPIRADO` (expirado); qualquer outro é inválido.
- Cadastro novo também funciona: a conta fica no banco simulado do navegador.

## Requisitos e setup

- Node.js 22.12 ou mais novo (referência em `.nvmrc`) e npm.
- A partir de um checkout limpo:

```sh
npm ci
npx playwright install chromium   # para test:stories, test:e2e e Lighthouse
npm run dev                        # http://localhost:8080, com mocks e painel
```

Nada depende de serviço privado ou segredo: tudo roda com os mocks locais.

## Variáveis de ambiente

Os arquivos `.env.development`, `.env.demo` e `.env.test` trazem os valores de cada modo; para sobrescrever localmente, crie um `.env.local` (referência completa em [.env.example](.env.example)). São validadas com zod no início: valor inválido falha com o nome da variável.

| Variável                 | Padrão                         | O que faz                                                                    |
| ------------------------ | ------------------------------ | ---------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`      | `/api`                         | Base das chamadas REST (Axios)                                               |
| `VITE_SOCKET_URL`        | `wss://realtime.kurio.mock`    | Servidor Socket.IO (com mocks, interceptado pelo MSW; não existe de verdade) |
| `VITE_HTTP_TIMEOUT_MS`   | `8000`                         | Timeout das requisições, em ms                                               |
| `VITE_ENABLE_MOCKS`      | `true`                         | Liga o MSW (REST + Socket.IO simulados)                                      |
| `VITE_MOCK_SCENARIO`     | `default`                      | Cenário inicial dos mocks                                                    |
| `VITE_MOCK_SEED`         | `42`                           | Semente do gerador pseudoaleatório (latência reproduzível)                   |
| `VITE_MOCK_LATENCY`      | `variable`                     | `variable` (150–400 ms), `fixed` (50 ms, testes) ou `none`                   |
| `VITE_ENABLE_MOCK_PANEL` | `false` (`true` em dev e demo) | Painel flutuante "Mocks"                                                     |
| `VITE_ENABLE_REALTIME`   | `true`                         | Tempo real (desligado só nos testes unitários)                               |

| Modo            | Arquivo            | Uso                                                |
| --------------- | ------------------ | -------------------------------------------------- |
| desenvolvimento | `.env.development` | `npm run dev`: mocks, latência variável, painel    |
| demonstração    | `.env.demo`        | Deploy e Lighthouse: igual ao dev, build otimizado |
| teste           | `.env.test`        | E2E: mocks, latência fixa, sem painel              |

## Comandos

| Comando                             | O que faz                                                                               |
| ----------------------------------- | --------------------------------------------------------------------------------------- |
| `npm run dev`                       | Desenvolvimento com mocks (http://localhost:8080)                                       |
| `npm run build`                     | Typecheck + build de produção                                                           |
| `npm run build:demo`                | Build de demonstração (mocks ligados), usado no Lighthouse                              |
| `npm run build:deploy`              | `build:demo` + Storybook em `dist/storybook` (comando do deploy)                        |
| `npm run preview`                   | Serve o build em http://localhost:4173                                                  |
| `npm run typecheck`                 | Verificação de tipos (modo estrito)                                                     |
| `npm run lint`                      | ESLint, incluindo as fronteiras entre camadas                                           |
| `npm run format` / `format:check`   | Prettier                                                                                |
| `npm run test:unit`                 | Testes unitários e de integração (Vitest, jsdom)                                        |
| `npm run test:coverage`             | Os mesmos com cobertura e metas por pasta (`coverage/index.html`)                       |
| `npm run test:stories`              | Cada story como teste em Chromium: render, `play` e axe                                 |
| `npm run test:e2e`                  | Playwright: build de teste, preview e projetos desktop, mobile e tablet                 |
| `npm run test:visual:docker`        | Regressão visual no container oficial do Playwright (exige Docker)                      |
| `npm run test:visual:update:docker` | Gera/atualiza as baselines visuais (exige Docker)                                       |
| `npm run storybook`                 | Storybook em http://localhost:6006                                                      |
| `npm run build-storybook`           | Storybook estático em `storybook-static/`                                               |
| `npm run lighthouse`                | Auditoria Lighthouse (mobile e desktop, 2 páginas × 3 medições) → `reports/lighthouse/` |
| `npm run analyze` / `budget`        | Mapa do bundle (`reports/bundle/`) / orçamento de tamanho do bundle inicial             |
| `npm run msw:init`                  | Gera o Service Worker do MSW em `public/`                                               |

O CI (`.github/workflows/ci.yml`) roda tipos, lint, formatação, cobertura, orçamento do bundle, stories, E2E e, em outro job, a regressão visual no container; publica `playwright-report/` e `coverage/` como artefatos. Detalhes de cada suíte, depuração com trace e a matriz dos 12 cenários E2E: [tests/README.md](tests/README.md).

## Telas

| Rota                                  | Tela                                                                                        | Acesso       |
| ------------------------------------- | ------------------------------------------------------------------------------------------- | ------------ |
| `/`                                   | Início com catálogo (`?busca`, `colecoes`, `redes`, `min`, `max`, `aba`, `ordem`, `pagina`) | público      |
| `/nft/:id`                            | Detalhe do NFT (`?edicao`)                                                                  | público      |
| `/carrinho`                           | Carrinho com cupom e cotação                                                                | público      |
| `/entrar`, `/cadastro`                | Login e cadastro (diálogo no desktop, tela cheia no mobile)                                 | só deslogado |
| `/checkout/pagamento`                 | Pagamento: dados do colecionador, carteira e rede, revisão                                  | privado      |
| `/pedidos/:id`                        | Pedido: pendente, confirmado (recibo) ou recusado                                           | privado      |
| `/perfil`, `/carteiras`, `/favoritos` | Área da conta                                                                               | privado      |

Rota privada sem sessão vai para `/entrar?redirect=<destino>` e volta depois do login. Em qualquer tela, `?auth=entrar` abre o login sobre ela. Toda rota abre por acesso direto e refresh (rewrite SPA no deploy).

## Cenários dos mocks

O cenário decide latência, falhas e o resultado do pagamento. Formas de escolher (da mais forte para a mais fraca):

1. **Console**: `__kurioMocks.setScenario('slow')` (troca sem resetar) ou `__kurioMocks.reset('slow')` (volta às fixtures já no cenário).
2. **URL**: `?__scenario=slow` ou combinados, `?__scenario=slow,favorites-fail` (aplicado e removido da URL).
3. **Painel "Mocks"** (botão no canto inferior esquerdo, em dev e no deploy): lista de cenários, "Resetar tudo" e ações de tempo real e pedidos.
4. **Ambiente**: `VITE_MOCK_SCENARIO`.

A escolha fica salva no navegador até mudar ou resetar. **Resetar**: "Resetar tudo" no painel ou `__kurioMocks.reset()`; volta integralmente às fixtures e limpa o estado do app (`kurio:*`).

| Cenário                 | O que simula                                                 |
| ----------------------- | ------------------------------------------------------------ |
| `default`               | Sucesso, latência variável, pagamento confirmado em 3 s      |
| `empty`                 | Catálogo sem resultados                                      |
| `slow`                  | Latência de 2 a 4 s (skeletons)                              |
| `out-of-order`          | Buscas respondem fora de ordem (a primeira chega por último) |
| `offline`               | Sem rede e socket recusando conexão                          |
| `server-error`          | 500 no catálogo e no detalhe                                 |
| `flaky`                 | 503 nas 2 primeiras chamadas de cada rota, depois sucesso    |
| `session-expired`       | Sessão expira 10 s após o login                              |
| `forbidden`             | 403 ao consultar pedido                                      |
| `signup-conflict`       | `novo@kurio.dev` já cadastrado                               |
| `favorites-fail`        | Falha ao favoritar e desfavoritar                            |
| `price-change-checkout` | Preço do 1º item sobe 10% na revisão do pedido (com evento)  |
| `sold-out-checkout`     | Edição do 1º item esgota na revisão do pedido (com evento)   |
| `order-timeout`         | Pedido gravado, mas a 1ª resposta não chega                  |
| `payment-rejected`      | Pagamento recusado ("Saldo insuficiente na carteira")        |
| `payment-slow`          | Pedido fica pendente por 20 s                                |
| `wallet-refused`        | Carteira recusa a conexão                                    |

Controles no console (os mesmos do painel e dos testes E2E):

```js
__kurioMocks.nft.update('emerald-ape-042', { price: '1.31' }); // muda o banco e emite nft.updated
__kurioMocks.nft.update('emerald-ape-042', { editions: [{ id: '1-50', available: 0 }] });
__kurioMocks.orders.resolve('order-0001', 'confirmed'); // ou 'rejected', 'motivo'
__kurioMocks.session.expire(); // expira as sessões ativas
__kurioMocks.socket.drop(); // derruba o socket (reconecta sozinho)
__kurioMocks.socket.setOffline(true); // recusa novas conexões
__kurioMocks.socket.replayLast('nft.updated'); // reenvia o último evento (duplicata)
__kurioMocks.socket.emitStale('emerald-ape-042'); // evento com versão antiga
__kurioMocks.getState(); // banco, log de requisições e eventos
```

## Como reproduzir os fluxos de falha

Em todos: abra o app (`npm run dev` ou o deploy) e entre como `ana@kurio.dev` / `Kurio@2026` quando o fluxo for privado.

| Fluxo                          | Passo a passo                                                                                                                                                                                               | O que acontece                                                                                                                                                              |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Timeout do pedido              | `?__scenario=order-timeout` → item no carrinho → pagamento → conectar carteira → revisar → "Confirmar compra"                                                                                               | "Verificando seu pedido…" (a 1ª resposta não chega; em ~8 s o app tenta de novo com a mesma chave) → abre o **mesmo** pedido; `__kurioMocks.getState().orders` tem 1 pedido |
| Refresh no meio do envio       | Igual ao anterior, mas recarregue a página logo depois de confirmar                                                                                                                                         | Ao voltar ao pagamento, o app reenvia a tentativa salva e abre o mesmo pedido                                                                                               |
| Clique repetido                | Clique várias vezes em "Confirmar compra"                                                                                                                                                                   | Um pedido só (botão ocupado, mesma chave)                                                                                                                                   |
| Pagamento recusado             | `?__scenario=payment-rejected` → comprar                                                                                                                                                                    | Pedido pendente → em 3 s "Pagamento recusado" com o motivo; itens continuam no carrinho; "Tentar novamente" volta ao pagamento com os dados preenchidos                     |
| Preço alterado no checkout     | `?__scenario=price-change-checkout` → comprar até "Revisar pedido"                                                                                                                                          | A revisão mostra "1.19 ETH → 1.309 ETH" e só libera "Confirmar compra" após "Aceitar novos valores"                                                                         |
| Preço muda durante a revisão   | Com a revisão aberta: `__kurioMocks.nft.update('emerald-ape-042', { price: '1.31' })`                                                                                                                       | Banner de atualização + revisão bloqueada ("Os valores mudaram. Atualize a revisão.") → "Atualizar valores" mostra o antes/depois                                           |
| Edição esgota                  | `?__scenario=sold-out-checkout` → revisar o pedido                                                                                                                                                          | Bloqueio com "Voltar ao carrinho"                                                                                                                                           |
| Cotação expira                 | Abra a revisão e espere 2 min                                                                                                                                                                               | "Cotação expirada" e "Atualizar valores"                                                                                                                                    |
| Carteira recusa                | `?__scenario=wallet-refused` → pagamento → "Conectar carteira"                                                                                                                                              | "Conexão recusada pela carteira" + "Tentar novamente"; sem conexão, a revisão não abre                                                                                      |
| Sessão expirada                | `?__scenario=session-expired` → entrar → esperar 10 s (ou `__kurioMocks.session.expire()`)                                                                                                                  | Em tela privada: login com aviso de sessão expirada e volta ao mesmo lugar; no pagamento, o rascunho volta para a mesma pessoa e some para outra                            |
| Socket cai com pedido pendente | `?__scenario=payment-slow` → comprar → `__kurioMocks.socket.setOffline(true)` e `__kurioMocks.socket.drop()` → `__kurioMocks.orders.resolve('<id>', 'confirmed')` → `__kurioMocks.socket.setOffline(false)` | Banner "Conexão em tempo real perdida…"; ao reconectar, o app consulta o servidor e mostra o recibo confirmado                                                              |
| Evento repetido ou antigo      | Com um NFT aberto: `__kurioMocks.socket.replayLast('nft.updated')` e `__kurioMocks.socket.emitStale('emerald-ape-042')`                                                                                     | Nada muda (duplicata e versão antiga são ignoradas)                                                                                                                         |
| Favoritar falha                | `?__scenario=favorites-fail` → favoritar                                                                                                                                                                    | O coração volta ao estado anterior com aviso e "Tentar novamente"                                                                                                           |
| Servidor fora / instável       | `?__scenario=server-error` ou `flaky` → Início                                                                                                                                                              | Erro com "Tentar novamente" / recuperação automática após as falhas                                                                                                         |
| Sem rede                       | `?__scenario=offline`                                                                                                                                                                                       | Erros de rede com nova tentativa e banner de tempo real                                                                                                                     |
| Rede lenta                     | `?__scenario=slow`                                                                                                                                                                                          | Skeletons no catálogo, no detalhe e no resumo do carrinho                                                                                                                   |
| Buscas fora de ordem           | `?__scenario=out-of-order` → buscar "ape" e logo "apex"                                                                                                                                                     | Vale só a última busca                                                                                                                                                      |
| Pedido de outra conta          | Copie a URL de um pedido da ana, saia e entre como `bruno@kurio.dev`                                                                                                                                        | "Este pedido não pertence à sua conta"                                                                                                                                      |

## Estrutura e padrão Facade

A UI só conversa com **facades** (`src/facades/<domínio>/use<Domínio>Facade()`), que expõem estado de tela (`loading`, `empty`, `error`, `success`) e comandos, e escondem cache, HTTP, otimismo e tempo real. Componentes são apresentação pura (props e callbacks) e têm story; as fronteiras são verificadas pelo ESLint.

```text
src/
  routes/      rotas (TanStack Router, file-based)
  pages/       composição de cada tela (usa facades)
  components/  ui/ (shadcn), layout/, marketplace/<grupo>/ (apresentação pura)
  facades/     estado de tela + comandos por domínio
  services/    cliente HTTP (Axios) e api/<recurso>.service.ts
  contracts/   schemas zod compartilhados com os mocks
  realtime/    cliente Socket.IO, dedupe, versão, reconexão
  mocks/       MSW: banco, fixtures, handlers, socket, cenários, controle, painel
tests/e2e/     Playwright (specs, page objects, regressão visual)
```

Camadas, sessão, carrinho, cache, tempo real, pedidos, mocks, testes, decisões de UX e limitações: [ARCHITECTURE.md](ARCHITECTURE.md).

## Deploy

Vercel, configurado em [vercel.json](vercel.json): comando `npm run build:deploy` (app + Storybook em `/storybook/`), saída `dist`, rewrite SPA (acesso direto e refresh em qualquer rota), cache `immutable` para `/assets/*` e `mockServiceWorker.js` sem cache.

1. Na Vercel, importe o repositório do GitHub (framework "Vite"; o `vercel.json` já define build e saída).
2. Variáveis de ambiente: nenhuma obrigatória. O build usa o `.env.demo` versionado (sem segredos); se quiser declará-las no projeto, copie os valores de lá.
3. Depois do deploy, preencha a URL em [Links](#links) e rode a checagem:

```sh
BASE_URL=https://<seu-deploy>.vercel.app npx playwright test --project=chromium-desktop -g @smoke
```

Ela cobre acesso direto e refresh no detalhe, carrinho e 404, o pagamento pedindo login, uma compra completa até o recibo, um evento de preço chegando pelo socket e o Storybook publicado. Manualmente: abra o painel "Mocks", altere o preço de um NFT com o detalhe aberto e veja o aviso chegar.
