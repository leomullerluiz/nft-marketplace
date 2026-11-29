# SPEC-17 — Pagamento

> Depende de: 15, 16 · Desbloqueia: 18

## Objetivo

Tela de pagamento com dados do colecionador, seleção de carteira cadastrada e rede, simulação de conexão/recusa/desconexão, revisão antes do envio e revalidação de preço, disponibilidade, cupom e taxas, exigindo nova confirmação quando algo muda. Atende §3 "Pagamento", §7 (cenário de cotação desatualizada) e §9.9.

A criação do pedido, idempotência e estados ficam na SPEC-18; esta spec termina no clique de "Confirmar compra" com uma cotação válida e reconhecida pelo usuário.

## Rota

`/checkout/pagamento` (privada). `beforeLoad`: carrinho vazio → redireciona para `/carrinho` com toast; existe tentativa de pedido pendente (SPEC-18) → redireciona para `/pedidos/$orderId`.

## Facade (`src/facades/checkout/`)

```ts
type CheckoutStep = 'editing' | 'reviewing' | 'submitting';

interface CheckoutFacade {
  cart: CartFacade; quote: QuoteFacade; wallets: WalletsFacade; connection: WalletConnectionFacade;
  form: UseFormReturn<CollectorForm>;           // react-hook-form + zod; rascunho persistido
  selectedWalletId: string | null; selectWallet(id: string): void;
  network: Network; setNetwork(n: Network): void;   // default = rede da carteira
  step: CheckoutStep;
  openReview(): Promise<void>;                  // valida form + carteira conectada + nova cotação
  review: {
    quote: Quote | null;
    changes: QuoteChange[];                     // diff entre a cotação que o usuário viu e a nova
    acknowledged: boolean;
    acknowledge(): void;                        // "Aceitar novos valores"
  };
  canConfirm: boolean;                          // reviewing && quote válida && !stale && (changes vazio || acknowledged) && conectado
  blockReason: string | null;                   // texto acessível do motivo
  confirm(): Promise<void>;                     // SPEC-18
}
```

### Revalidação

1. **Abrir revisão** (`openReview`): valida formulário (foco no primeiro erro), exige carteira selecionada e conectada, faz `POST /quotes { network, purpose: 'review' }` novo (nunca usa cache). O `purpose: 'review'` marca a cotação da revisão: é o gatilho determinístico dos cenários `price-change-checkout` e `sold-out-checkout` (SPEC-06).
2. Calcula `changes` comparando com a cotação exibida antes (`lastSeenQuote.hash`): preço por item, disponibilidade, cupom (expirado/removido), taxa e total. Se houver `issues` bloqueantes (esgotado/estoque insuficiente), mostra e oferece "Voltar ao carrinho".
3. Se `changes` não vazio → diálogo mostra o diff ("1.19 → 1.31 ETH") e exige "Aceitar novos valores" antes de habilitar "Confirmar compra".
4. Enquanto a revisão está aberta:
   - `nft.updated` de item do carrinho → cotação marcada `isStale`, botão desabilitado com "Os valores mudaram. Atualize a revisão." + botão "Atualizar valores" (nova cotação → novo diff → nova confirmação).
   - Cotação expira (`expiresAt`, relógio) → mesma regra.
5. Servidor ainda pode responder `409 QUOTE_OUTDATED` / `AVAILABILITY_CONFLICT` / `410 QUOTE_EXPIRED` na criação (SPEC-18): a facade volta para `reviewing` com a nova cotação de `details.quote` e exige nova confirmação.

### Rascunho e retomada

- Formulário, carteira e rede salvos em `sessionStorage['kurio:checkout-draft:<userId>']` (debounce 300ms). Restaurados ao voltar (inclusive após expiração de sessão e novo login do mesmo usuário — SPEC-09).
- Removido ao confirmar o pedido.

## UI

### Desktop

Breadcrumb Início / Mercado / Pagamento. Duas colunas:

- **Esquerda — "Perfil do colecionador"** (`CollectorProfileForm`, 2 colunas): Nome de exibição*, Nome de usuário*, E-mail* (pré-preenchidos do perfil), Rede* (Select), Endereço da carteira* (preenchido pela carteira selecionada, somente leitura com "Trocar carteira"), ENS (opcional), Código de indicação (opcional — o Figma marca obrigatório, mas não há regra de negócio; desvio documentado), Observação do colecionador (opcional, ≤ 280, contador). Os 10 campos do Figma foram reduzidos aos que têm função (comentário #20): documentar no ARCHITECTURE.md.
- **Direita — "Seus NFTs"**: itens com "(x 2)" e subtotal por linha; "Tem um código promocional? Aplique aqui" (reusa `PromoCodeInput`); Subtotal, Desconto, Taxa de rede, Total (da cotação); **"Carteira e rede"** (`WalletSelector` com as carteiras cadastradas + estado de conexão por carteira: "Conectar" → `connecting` → "Conectada" | "Conexão recusada — tentar novamente"; "Desconectar"); "Revisar pedido" (primário).
- Sem carteira cadastrada: card "Cadastre uma carteira para continuar" → `/carteiras?redirect=/checkout/pagamento`.

### Mobile

Título "Pagamento com carteira" com voltar; "Carteira conectada" + "Trocar carteira"; `WalletOption` (Reserva — nova.kurio.eth, Rede Polygon; Principal — 0xA91F…E82C, Ethereum) com menu ⋮ (Conectar/Desconectar, Editar → `/carteiras`); "Carteira e rede"; Total; "Revisar pedido" fixo no rodapé. Formulário do colecionador recolhido em `Collapsible` "Dados do colecionador" (pré-preenchido; expande se houver erro).

### `OrderReviewDialog`

Dialog (desktop) / Drawer bottom (mobile) com foco preso: itens, carteira e rede, cupom, subtotal, desconto, taxa, total, validade da cotação ("válida por 1:45", `aria-live="off"`; anúncio só quando expira), bloco de mudanças (lista com antes/depois, ícones e texto), "Aceitar novos valores", "Confirmar compra" (`loading` e desabilitado durante envio), "Voltar".

## Storybook

`CollectorProfileForm` (Default, Errors, Prefilled), `WalletSelector` com conexão (Disconnected, Connecting, Connected, Rejected), `OrderReviewDialog` (NoChanges, PriceChanged, SoldOut, CouponExpired, Stale, Expired, Submitting, Mobile). `Pages/Checkout`: Desktop, Mobile, NoWallets, PriceChangeDuringReview (`play` dispara o controle do mock).

## Testes unitários

- `facades/checkout/quote-diff.test.ts` (puro): sem mudanças; preço subiu/baixou; item esgotado; cupom expirado; taxa mudou; total; ordenação estável do diff.
- `facades/checkout/can-confirm.test.ts` (puro): tabela verdade de `canConfirm` e `blockReason` (sem carteira, desconectada, stale, expirada, mudanças não aceitas, submitting).
- `facades/checkout/use-checkout-facade.test.tsx` (MSW node, fake timers):
  - `openReview` com formulário inválido não chama `/quotes`;
  - cotação nova diferente da vista → `changes` preenchido e `canConfirm` falso até `acknowledge`;
  - evento `nft.updated` durante a revisão → `isStale` e `canConfirm` falso; "Atualizar valores" gera novo diff;
  - expiração por tempo bloqueia;
  - rascunho salvo e restaurado; descartado para outro usuário.
- `components/marketplace/checkout/order-review-dialog.test.tsx`: foco preso; botão de confirmar com motivo acessível quando bloqueado; mudanças anunciadas como lista.

## Testes E2E

`specs/09-tempo-real-checkout.spec.ts` (§9.9):

1. Ana com item no carrinho → pagamento → conecta carteira → "Revisar pedido".
2. `mocks.updateNft(id, { price: '1.31' })` → banner + revisão bloqueada ("Os valores mudaram") → "Atualizar valores" mostra 1.19 → 1.31 → só depois de "Aceitar novos valores" o "Confirmar compra" habilita.
3. Edição esgota durante a revisão (`sold-out-checkout`) → bloqueio com "Voltar ao carrinho".
4. Cotação expira (relógio +2 min) → bloqueio e atualização.
5. `wallet-refused` → "Conexão recusada" e tentar novamente; desconectar → "Revisar pedido" bloqueado.
6. Validação: campos obrigatórios vazios → erros associados e foco no primeiro (§9.11).
7. `@mobile`: fluxo completo de revisão no drawer.

## Critérios de aceite

- [ ] Nunca é possível confirmar com cotação desatualizada, expirada ou mudanças não aceitas.
- [ ] Carteiras cadastradas usadas; conexão, recusa e desconexão simuladas.
- [ ] Rascunho preservado em expiração de sessão.
- [ ] Revisão acessível (foco, anúncios, motivo do bloqueio em texto).

## Notas de implementação (29/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Campos do formulário | `CheckoutCollectorForm` com Nome de exibição, Nome de usuário, E-mail, Rede, Endereço da carteira (somente leitura + "Trocar carteira"), ENS, Código de indicação e Observação (≤ 280, contador). Os 10 campos do Figma foram reduzidos aos que têm função (comentário #20); "Código de indicação" é opcional | Registro para o ARCHITECTURE.md, que só é criado na SPEC-22 |
| Nome do componente | `CheckoutCollectorForm` (story `Marketplace/Checkout/CheckoutCollectorForm`) em vez de `CollectorProfileForm` | O nome já é do formulário de perfil (SPEC-14), com outros campos |
| Esquema | `CollectorFormSchema` em `contracts/orders.ts`, ao lado do `CollectorInput`; vazios viram `undefined` no envio (`toCreateOrderCollector`) | A facade (validação) e o componente (tipos) usam o mesmo esquema sem cruzar camadas |
| Desatualização na revisão | A facade assina `nft.updated` e marca a revisão como desatualizada só se o evento é **posterior** à cotação (`occurredAt > issuedAt`) e muda preço ou deixa a edição sem estoque suficiente | O evento disparado pela própria cotação da revisão (cenário `price-change-checkout`) pode chegar depois da resposta; com o relógio do cliente, a revisão nasceria desatualizada |
| Base do diff | A diferença é sempre contra a última cotação **aceita** (a do resumo ao abrir; a da revisão depois de "Aceitar novos valores" ou quando não há mudanças) | Mudança não aceita continua aparecendo depois de "Atualizar valores" |
| Validade | Relógio de 1 s só com a revisão aberta; "Cotação válida por m:ss" com `aria-live="off"` e anúncio único ao expirar | Como na spec |
| Confirmar | `confirm()` cria o pedido (`POST /orders`) e devolve o `Order`; a página navega para `/pedidos/$orderId`. Cliques repetidos recebem a mesma promise; o mesmo corpo reusa a mesma `Idempotency-Key`. `QUOTE_OUTDATED`, `QUOTE_EXPIRED` e `AVAILABILITY_CONFLICT` voltam à revisão com a cotação de `details.quote`; `WALLET_DISCONNECTED` desconecta | Tentativa persistida, retentativas e estados do pedido ficam na SPEC-18 |
| Guard da rota | `beforeLoad` redireciona para `/carrinho` com toast quando o carrinho está vazio. O redirecionamento por tentativa pendente fica na SPEC-18 | Ainda não existe tentativa persistida |
| Pré-preenchimento | Perfil preenche só os campos vazios (o que já foi digitado vence); com rascunho, o perfil não é usado | Achado no E2E: o perfil chegando depois apagava o que a pessoa tinha digitado |
| Rascunho | `sessionStorage['kurio:checkout-draft:<userId>']` com formulário, carteira e rede; debounce de 300 ms e gravação imediata ao sair da página (ex.: sessão expirou); removido ao criar o pedido | Como na spec |
| Mobile | Formulário em `Collapsible` "Dados do colecionador"; com erro, abre e foca o primeiro campo. Opções de carteira com menu ⋮ (Conectar/Desconectar, Editar). Revisão em gaveta (`vaul`) | Como na spec |
| Sem carteira | Card "Cadastre uma carteira para continuar" → `/carteiras?redirect=/checkout/pagamento`; a tela de carteiras mostra "Voltar ao pagamento" quando a principal existe | Fecha o caminho de volta |
| `WalletOption` | Linhas: apelido (com o estado à direita), provedor · rede, endereço | No mobile, nome, provedor e estado quebravam palavra por palavra |
| Testes | jsdom sem `setPointerCapture` (usado pela gaveta) recebeu stub no setup; testes de sessão que iam ao pagamento com carrinho vazio agora adicionam um item de visitante antes do login | Comportamento novo do guard |
