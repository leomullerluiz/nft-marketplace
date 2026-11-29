# Arquitetura

Visão técnica da Kurio: como o código é organizado, onde ficam as regras e por quê. O README cobre setup, comandos e cenários; as specs de implementação (`doc/specs/`) têm o detalhe de cada parte, com as "Notas de implementação" de cada decisão.

## 1. Camadas e padrão Facade

Regra central: **a UI só conversa com facades**. Componentes não sabem que existe HTTP, cache ou socket; facades não sabem como a tela é desenhada.

```text
┌──────────────────────────────────────────────────────────────┐
│ routes/        TanStack Router: validateSearch, beforeLoad,  │
│                loader (prefetch com *.queries.ts), component │
├──────────────────────────────────────────────────────────────┤
│ pages/         Composição da tela. Usa facades, passa props  │
│                para componentes de apresentação.             │
├──────────────────────────────────────────────────────────────┤
│ components/    Apresentação pura (props in, callbacks out).  │
│                Sem React Query, sem Axios. 100% Storybook.   │
├──────────────────────────────────────────────────────────────┤
│ facades/<dom>/ use<Dom>Facade(): estado de view + comandos.  │
│                Internamente: keys, queryOptions, mutations,  │
│                otimismo, invalidação, reação a eventos.      │
├──────────────────────────────────────────────────────────────┤
│ services/      api.<recurso>.<operação>() via Axios.         │
│                Valida a resposta com o schema de contracts/. │
├──────────────────────────────────────────────────────────────┤
│ contracts/     Schemas zod + tipos. Compartilhado com mocks/ │
└──────────────────────────────────────────────────────────────┘
   mocks/    (MSW REST + Socket.IO) fica FORA do app: só intercepta a rede.
   realtime/ (socket.io-client) entrega eventos às facades.
```

As fronteiras são verificadas pelo ESLint (`no-restricted-imports` em `eslint.config.js`): `npm run lint` falha se uma camada importar o que não pode.

| Camada          | Pode importar                                               | Não pode importar                                  |
| --------------- | ----------------------------------------------------------- | -------------------------------------------------- |
| `components/**` | `components/ui`, `lib`, `contracts` (tipos)                 | `facades`, `services`, React Query, Axios, `mocks` |
| `pages/**`      | `facades`, `components`, `lib`                              | `services`, Axios, React Query, `mocks`            |
| `routes/**`     | `pages`, `facades` (queries, guards, loaders)               | `services`, Axios, `mocks`                         |
| `facades/**`    | `services/api`, `contracts`, `realtime`, `lib`, React Query | `components`, `pages`, `mocks`                     |
| `services/**`   | `contracts`, `lib`, Axios                                   | camadas acima, `mocks`                             |
| `mocks/**`      | `contracts`, `lib`                                          | `facades`, `services`, `components`, `pages`       |

Toda facade devolve o mesmo formato de estado (`src/facades/shared/view-state.ts`) mais os comandos do domínio:

```ts
// src/facades/cart/use-cart-facade.ts (resumido)
export interface CartFacade extends Facade<Cart> {
  // Facade<T>: data, view ('loading' | 'empty' | 'error' | 'success'),
  //            isRefreshing, error (AppError), retry()
  updateQuantity(itemId: string, quantity: number): Promise<void>; // otimista + debounce
  removeItem(itemId: string): Promise<void>; // imediata, com "Desfazer"
  applyCoupon(code: string): Promise<boolean>;
  hasBlockingIssues: boolean;
}
```

A página escolhe o que mostrar a partir de `view` e passa props para componentes puros, que têm story e teste próprios. Comandos devolvem resultado (`{ ok, error: { code, message, fieldErrors } }`) para o formulário pôr o erro no campo certo, com foco.

```text
src/
  main.tsx        bootstrap: porta de inicialização dos mocks e render
  app/            providers, query client, router, sessão e tempo real
  routes/         rotas file-based (finas)
  pages/<tela>/   composição de cada tela
  components/     ui/ (shadcn customizado), layout/, marketplace/<grupo>/
  facades/<dom>/  session, catalog, nft, favorites, cart, quote, checkout, orders, profile, wallets, realtime
  services/       http/ (Axios, erros, interceptors) e api/<recurso>.service.ts
  contracts/      schemas zod + tipos
  realtime/       cliente Socket.IO, roteador de eventos, dedupe, versão
  lib/            eth, format, ids, canonical, announce, notify…
  mocks/          db, fixtures, handlers, socket, scenarios, control, devtools
  test/           setup do Vitest, MSW em Node, render com providers
tests/e2e/        Playwright (specs, page objects, visual)
docs/             contracts.md e events.md
```

## 2. Contratos tipados

`src/contracts/` define com zod cada entrada e saída da API e cada evento: o **mesmo schema** valida o corpo no servidor simulado (`ctx.body(Schema)`) e a resposta no cliente (`parseResponse(Schema, …)`). Divergência vira `CONTRACT_MISMATCH` (bug, não erro do usuário). Assim mocks e app não podem divergir em silêncio, e trocar o MSW por um backend real não muda as facades.

- **ETH** é sempre `EthString` (string decimal com até 18 casas). Toda conta usa `bigint` em wei (`src/lib/eth.ts`); `number` nunca representa dinheiro.
- **Erros**: envelope único `{ error: { code, message, fieldErrors, details, retryable, requestId } }`; no cliente, tudo vira `AppError` (`src/services/http/errors.ts`), inclusive falhas de rede, timeout e cancelamento.
- Referência completa: [docs/contracts.md](docs/contracts.md) (REST) e [docs/events.md](docs/events.md) (tempo real).

## 3. Sessão

| Item         | Decisão                                                                                                                                                                                                                    |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Transporte   | `Authorization: Bearer <token>` (interceptor do Axios)                                                                                                                                                                     |
| Persistência | `localStorage['kurio:session'] = { token, expiresAt, userId }`; nunca a senha                                                                                                                                              |
| Refresh      | O router valida a sessão (`GET /auth/session`) antes de resolver rotas privadas; 401 limpa e segue como visitante                                                                                                          |
| Expiração    | Proativa (timer até `expiresAt`) e reativa (401 `SESSION_EXPIRED` no interceptor). Vai para `/entrar?motivo=sessao-expirada&redirect=…` e volta ao mesmo lugar após o login                                                |
| Limpeza      | Logout e troca de usuário removem o cache privado (`['private']`, `['cart']`, `['session']`), fecham o socket, apagam rascunhos e tentativas de checkout de outros usuários e geram um novo token de carrinho de visitante |
| Rascunhos    | Pagamento: `sessionStorage['kurio:checkout-draft:<userId>']`, preservado na expiração para o **mesmo** usuário                                                                                                             |
| Multi-aba    | Evento `storage` em `kurio:session` sincroniza login, logout e troca de usuário entre abas                                                                                                                                 |

Trade-off: token em `localStorage` é legível por JavaScript (risco de XSS). Com backend real, o recomendado é cookie `httpOnly` + `SameSite`; o MSW não emula cookies `httpOnly` de forma realista, por isso a escolha aqui. Isolamento: todo dado privado fica sob `['private', userId, …]` no React Query, e o socket de cada sessão é uma conexão nova, sem listeners da anterior.

## 4. Carrinho e cotação

- **Sempre no servidor** (simulado). Visitante identificado por `X-Cart-Token` (uuid em `localStorage['kurio:cart-token']`); ao entrar, `POST /cart/merge` junta o carrinho do visitante ao do usuário (somando quantidades até o limite por pedido).
- **A cotação é a fonte dos totais**: `POST /quotes` devolve subtotal, desconto, taxa de rede e total já calculados. O cliente nunca soma valores para exibir; mostra a string da cotação. Uma cotação por versão do carrinho e rede (`['cart', scope, 'quote', version, network]`): resposta antiga nunca sobrescreve a nova.
- **Precisão**: valores em `EthString` e contas em `bigint` (wei), sem ponto flutuante; exibição truncada (nunca arredondada para cima) com o valor completo no `title`.
- **Problemas por item** (`issues`): preço mudou desde que entrou no carrinho, estoque insuficiente, edição esgotada. Bloqueantes impedem ir ao pagamento.
- Quantidade é otimista com debounce de 400 ms (cliques seguidos enviam só o valor final); remoção é imediata com "Desfazer".

## 5. Cache, retries e sincronização

`src/app/query-client.ts`: `staleTime` padrão 30 s; retry só para `AppError.retryable` (até 2, com backoff exponencial até 8 s); mutations sem retry automático; erro em segundo plano só vira toast se já havia dado em tela.

| Domínio           | Query key                                     | `staleTime` | Observação                                                                                                            |
| ----------------- | --------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------- |
| Catálogo          | `['public','nfts','list', query]`             | 30 s        | `keepPreviousData` (troca de filtro sem piscar); requisição anterior abortada; `nft.updated` corrige o preço no cache |
| Detalhe           | `['public','nfts','detail', id]`              | 30 s        | 404 sem retry; `nft.updated` aplica preço e disponibilidade                                                           |
| Sessão            | `['session', …]`                              | `Infinity`  | Atualizada por login e logout                                                                                         |
| Favoritos         | `['private', userId, 'favorites']`            | 60 s        | Otimista com rollback; favoritar como visitante é aplicado depois do login                                            |
| Carrinho          | `['cart', scope]`                             | 0           | `scope = user:<id>` ou `guest:<token>`; invalidado por `nft.updated` de item do carrinho                              |
| Cotação           | `['cart', scope, 'quote', version, network]`  | 60 s        | Marcada como desatualizada por evento até chegar a nova                                                               |
| Pedido            | `['private', userId, 'orders', 'detail', id]` | 0           | Consulta a cada 5 s enquanto `pending`                                                                                |
| Perfil, carteiras | `['private', userId, …]`                      | padrão      | `PATCH /me/profile` com `version` (409 se outra aba salvou antes)                                                     |

Respostas fora de ordem: parâmetros entram na key e o `signal` do React Query aborta a requisição anterior; no checkout, a cotação da revisão é sempre nova (`purpose: 'review'`) e descartada se outra foi pedida depois.

## 6. Tempo real

- **Transporte**: `socket.io-client` real, só `websocket`. Com mocks, o MSW intercepta o WebSocket e o `@mswjs/socket.io-binding` fala o protocolo Socket.IO (`src/mocks/socket/`). O cliente é carregado sob demanda depois que o MSW inicia (se fosse importado antes, guardaria o `WebSocket` original e iria à rede).
- **Envelope**: `{ id, type, resource, version, occurredAt, audience, data }` ([docs/events.md](docs/events.md)).
- **Roteador de eventos** (`src/realtime/event-router.ts`), nesta ordem: sessão (descarta eventos de uma conexão anterior) → contrato (zod) → audiência (descarta eventos de outro usuário) → duplicata (`id` já visto, últimos 500) → versão (descarta `version` ≤ a última conhecida, inclusive a que veio do REST) → assinantes.
- **Efeitos**: registrados uma vez no `RealtimeProvider`; cada domínio tem o seu (`catalog.events`, `nft.events`, `cart.events`, `orders.events`). Avisos ao usuário só quando o recurso está na tela (detalhe aberto ou item no carrinho), agrupados por 3 s.
- **Reconexão**: automática (500 ms a 5 s); banner "Conexão em tempo real perdida. Tentando reconectar…" enquanto isso. Ao reconectar (e quando o navegador volta a ficar online), reconcilia com REST: refaz as consultas ativas de NFTs, carrinho e pedidos.
- **Isolamento por sessão**: login, logout ou expiração fecham a conexão (com todos os listeners), limpam dedupe e versões e abrem outra com o token novo.

### Limitações do ambiente de mocks

- A interceptação de WebSocket do MSW roda na página, não no Service Worker: cada aba tem o próprio "servidor", e eventos não cruzam abas (o banco simulado, persistido em `localStorage`, é compartilhado).
- Não há rede real: latência e quedas vêm do runtime de cenários e da API de controle.
- O handshake é simplificado: token na query string (o binding não lê `auth` do Socket.IO).
- Não há `connectionStateRecovery`: eventos perdidos durante uma queda não são reenviados; o cliente reconcilia via REST.
- O binding não envia `ping`; o servidor simulado manda o heartbeat (senão o cliente cairia por "ping timeout" a cada ~30 s).

## 7. Pedidos

- **Idempotência**: antes de enviar, o cliente grava a tentativa (`localStorage['kurio:checkout-attempt:<userId>']`: chave, hash canônico do corpo, corpo, `orderId`). O mesmo corpo sempre usa a mesma `Idempotency-Key`; corpo diferente (nova cotação aceita, outra carteira ou rede) gera chave nova. No servidor, mesma chave + mesmo corpo devolve o mesmo pedido (`Idempotent-Replayed: true`); corpo diferente → `409 IDEMPOTENCY_CONFLICT`.
- **Sem resposta** (timeout ou queda de rede): "Verificando seu pedido…" e 3 retentativas (1 s, 2 s, 4 s) com a mesma chave; esgotadas, "Tentar novamente" (mesma chave). Refresh no meio do envio: ao abrir o pagamento, o cliente reenvia a tentativa salva e recupera o pedido. Com o pedido já criado, o pagamento leva direto a ele.
- **Revalidação**: o servidor confere a cotação contra o estado atual (`QUOTE_OUTDATED`, `QUOTE_EXPIRED`, `AVAILABILITY_CONFLICT`, com a nova cotação em `details.quote`); a revisão mostra o antes/depois e exige "Aceitar novos valores".
- **Estados**: `pending` → `confirmed` | `rejected` (terminais). A tela só mostra "confirmado" quando o servidor diz (evento `order.updated` ou `GET /orders/:id`). Confirmado: o servidor tira do carrinho só as quantidades compradas; recusado: devolve o estoque e o carrinho fica intacto.
- **Recibo**: snapshot do pedido (itens, preços, cupom, taxa, total, carteira); mudanças no catálogo depois não o alteram.

## 8. Mocks

- **Banco** (`src/mocks/db/`): estado único em memória, persistido em `localStorage['kurio:mock-db:v1']` (sobrevive a refresh); repositórios por domínio e serviços de preço e senha (PBKDF2 com salt, sem senha em claro).
- **Fixtures** (`src/mocks/fixtures/`): 60 NFTs gerados por semente, usuários ana e bruno, carteiras, cupons, carrinho do bruno. Arte das NFTs em SVG gerado por semente (data URI), no lugar dos assets do Figma.
- **Handlers REST** (`src/mocks/handlers/`): todo endpoint passa por `route()`, que aplica latência, regras do cenário e o envelope de erro.
- **Cenários** (`src/mocks/scenarios/registry.ts`): dados, não código espalhado; combináveis (`slow,favorites-fail`). Lista e forma de usar no README.
- **Determinismo**: PRNG `mulberry32(seed)` (`VITE_MOCK_SEED`), latência `fixed` (50 ms) nos testes, ids sequenciais (`order-0001`, `KUR-000001`), relógio via `Date.now()` (controlado por `page.clock` e `vi.useFakeTimers`).
- **Reset**: `window.__kurioMocks.reset()`, painel "Mocks" ou `?__scenario=…`; os testes E2E zeram o banco na primeira carga de cada aba.
- **Controle**: `window.__kurioMocks` e `/api/__mocks/*` (mesma API para painel, Playwright e ferramentas externas).
- **Inicialização**: o app renderiza sem esperar o Service Worker; requisições HTTP e o socket aguardam uma porta (`src/lib/startup-gate.ts`) que abre quando os mocks estão prontos.

## 9. Testes

| Nível                 | Ferramenta                                        | O que cobre                                                                                          | Números                         |
| --------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------- |
| Unitário e integração | Vitest + jsdom + MSW em Node                      | regras (`lib`, contratos, realtime), facades contra os handlers reais, componentes e páginas com axe | 1.069 testes                    |
| Stories               | Storybook 10 + Vitest (Chromium)                  | toda story renderiza, executa o `play` e passa no axe (violação falha)                               | 298                             |
| E2E                   | Playwright (desktop 1440, mobile 390, tablet 768) | os 12 cenários do §9 + infraestrutura + axe e reflow por rota                                        | 193                             |
| Visual                | Playwright no container oficial                   | 9 telas × desktop e mobile                                                                           | 18 baselines                    |
| Performance           | Lighthouse CI                                     | Início e Detalhe, mobile e desktop, 3 medições                                                       | `reports/lighthouse/summary.md` |

Metas de cobertura (linhas e branches; `npm run test:coverage` falha abaixo delas): `lib`, `contracts` e `realtime` ≥ 90%; `mocks/db` e `mocks/scenarios` ≥ 85%; `services` e `facades` ≥ 80%; `components/marketplace` ≥ 70%; projeto ≥ 75% (atual: ~94% de linhas). Detalhes, matriz dos cenários e depuração em [tests/README.md](tests/README.md).

## 10. Decisões de UX e desvios do Figma

### Acessibilidade e design system

| Desvio                                                      | Motivo                                                                         |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Texto de erro `#FF5C6B`                                     | Contraste AA                                                                   |
| Borda de input `#8A5A3C`                                    | Contraste 3:1 de componente                                                    |
| Botão destrutivo com fundo `#D21F30` (`destructive-strong`) | Branco sobre `#ED1B2E` dá 4,38:1                                               |
| Overlay 60% nos modais                                      | Separação visual e foco (comentário #58)                                       |
| Controles com 44 px de altura no mobile                     | Alvo de toque (Figma: 40 px; ícones de 32–36 px)                               |
| Valores em ETH lidos com vírgula ("1,206 ETH")              | Leitores de tela em pt-BR liam "mil duzentos e seis"; na tela continua o ponto |
| Formulários validam no envio (não ao sair do campo)         | O erro deslocava o botão e o clique se perdia                                  |
| Só tema escuro                                              | O Figma só tem o escuro (#9); variáveis permitem um claro depois               |

### Telas e fluxos

| Ponto                                                          | Decisão                                                                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Marca "GreenMint" no arquivo                                   | Kurio em todas as telas                                                                                                                   |
| "Igual à carteira principal" desenhado como rádio              | Checkbox (opção binária, não exclusiva)                                                                                                   |
| Lixeira no card mobile do carrinho                             | Alvo explícito para remover (comentário #16)                                                                                              |
| Formulário "Perfil do colecionador" com 10 campos no pagamento | 8 campos com função (nome, usuário, e-mail, rede, endereço da carteira, ENS, indicação, observação); "Código de indicação" opcional (#20) |
| Chip "METAMASK · WALLETCONNECT · COINBASE"                     | Provedor real de cada carteira cadastrada (#70)                                                                                           |
| Estados pendente e recusado da transação (não desenhados)      | Variantes do mesmo `TransactionReceipt` (#19)                                                                                             |
| Confirmação, Perfil e Carteiras sem versão mobile              | Layout desktop em 1 coluna (#3)                                                                                                           |
| ENS com select de sufixo                                       | Campo com sufixo fixo ".eth" (#18)                                                                                                        |
| Edições divergentes entre desktop e mobile                     | Lista do desktop (1/1, 1/10, 1/50, ABERTA)                                                                                                |
| Coleções fora de ordem (#12)                                   | Filtros em ordem alfabética, combináveis (#4)                                                                                             |
| "Ordenar por" sem opções (#6)                                  | Listados recentemente, Menor preço, Maior preço, Mais populares                                                                           |
| Botão central da barra mobile sem função (#8)                  | Leva ao catálogo (busca e filtros)                                                                                                        |
| Login e cadastro                                               | Diálogo sobre a página no desktop, tela cheia no mobile; `/entrar` e `/cadastro` para acesso direto                                       |
| "Ver no Etherscan"                                             | Transações são simuladas: abre "Transação simulada" com hash, rede, bloco e o aviso de que não há registro em rede real                   |
| Totais                                                         | Sempre da cotação da API (o Figma tinha subtotal que não fechava)                                                                         |

### Fora do escopo

Visíveis, mas com `aria-disabled` e o texto "Indisponível nesta demonstração" (nunca simulam sucesso): itens "Criadores" e "Aprenda" do header, login social, "Esqueceu a senha?", itens Atividade, Ofertas, Arquivos baixados e Suporte do menu da conta, e links institucionais do rodapé.

## 11. Limitações conhecidas e próximos passos

- **Backend simulado**: o MSW roda no navegador (dados por navegador, eventos não cruzam abas). Para produção: trocar os handlers por uma API real, sem tocar em facades e componentes (contratos zod já definidos).
- **Token em `localStorage`**: migrar para cookie `httpOnly` com backend real.
- **Carteiras e pagamento simulados**: sem WalletConnect, MetaMask ou transação on-chain; a conexão e o pagamento seguem os cenários.
- **Arte gerada**: SVGs por semente no lugar dos assets do Figma (exportação pendente).
- **LCP do detalhe no mobile** (~3,4 s em 4G lento simulado; Performance 92): inclui o registro do Service Worker do MSW e a latência simulada da demo; ausente com backend real (`reports/lighthouse/summary.md`).
- **Recuperação de eventos**: sem `connectionStateRecovery` do Socket.IO; a reconciliação é via REST.
- **Próximos passos**: tema claro (variáveis prontas), histórico de pedidos na conta, recuperação de senha, internacionalização de moeda e idioma.
