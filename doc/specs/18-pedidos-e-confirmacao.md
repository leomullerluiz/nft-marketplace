# SPEC-18 — Pedidos e confirmação

> Depende de: 17 · Desbloqueia: 19–22

## Objetivo

Criação idempotente do pedido, estados pendente/confirmado/recusado via `order.updated` e consulta REST, recuperação após timeout, refresh ou queda de conexão sem criar outra compra, recibo como snapshot imutável e remoção do carrinho apenas dos itens e quantidades comprados. Atende §3 "Pagamento e confirmação", §5 (Pedidos), §7 e testes §9.6, §9.7, §9.10. Eliminatório: compra confirmada sem resposta da simulação.

## Contratos

### `POST /orders`

Headers: `Authorization`, `Idempotency-Key: <uuid v4>`. Corpo `CreateOrderInput { quoteId, quoteHash, walletId, network, collector, note? }`.

| Situação | Resposta |
| --- | --- |
| Nova chave, cotação válida, carteira conectada | `201` `Order { status: 'pending' }` |
| Mesma chave, mesmo payload (hash canônico do corpo) | `200` mesmo `Order` (estado atual) + header `Idempotent-Replayed: true` |
| Mesma chave, payload diferente | `409 IDEMPOTENCY_CONFLICT` |
| Cotação de preço/estoque/cupom divergente do estado atual | `409 QUOTE_OUTDATED` com `details.quote` nova |
| Estoque insuficiente | `409 AVAILABILITY_CONFLICT` |
| Cotação vencida | `410 QUOTE_EXPIRED` |
| Carteira desconectada | `409 WALLET_DISCONNECTED` |
| Cenário `order-timeout` | pedido é criado e a resposta só chega depois do timeout do cliente (1ª tentativa) |

No servidor simulado, ao criar: reserva estoque, grava snapshot (itens, preços, cupom, taxa, total, carteira), agenda a transição conforme cenário (`payment.outcome`, `afterMs`). Na transição: atualiza `status`, `version + 1`, `txHash` (confirmado) ou `failureReason` (recusado), libera estoque se recusado, remove do carrinho do usuário **apenas** as quantidades compradas se confirmado, e emite `order.updated` para `audience.user`. Confirmado e recusado são terminais (transições posteriores são ignoradas).

### `GET /orders/:id` → `Order` (403 `FORBIDDEN` se de outro usuário; 404 `ORDER_NOT_FOUND`)
### `GET /orders?status=pending` → `Order[]` (recuperação)

## Tentativa de pedido (cliente)

```ts
// localStorage['kurio:checkout-attempt:<userId>']
type CheckoutAttempt = {
  idempotencyKey: string;
  payloadHash: string;          // hash canônico do CreateOrderInput
  payload: CreateOrderInput;
  orderId: string | null;       // preenchido quando a resposta chega
  createdAt: string;
};
```

Regras:

- Gerar chave nova **somente** quando o payload muda (nova cotação aceita, outra carteira/rede). Reenvio do mesmo payload reusa a chave.
- Clique repetido: `confirm()` retorna a mesma promise enquanto houver envio em andamento (guarda por ref) e o botão fica desabilitado/`loading`.
- `TIMEOUT`/`NETWORK_ERROR`: estado "Verificando seu pedido…" e retentativa automática com a mesma chave e payload (3 tentativas, backoff 1s/2s/4s). Esgotadas, mostra "Não conseguimos confirmar o envio" com "Tentar novamente" (mesma chave) — nunca cria outra compra.
- Refresh com tentativa sem `orderId`: ao abrir `/checkout/pagamento`, a facade reenvia o mesmo payload com a mesma chave para recuperar o pedido.
- Refresh com `orderId`: redireciona para `/pedidos/$orderId`.
- Tentativa removida quando o pedido fica terminal ou quando o usuário recomeça após recusa.
- Login de outro usuário: tentativas são de outro `userId` e não são lidas.

## Facade (`src/facades/orders/`)

```ts
interface OrderFacade extends Facade<Order> {
  status: OrderStatus | undefined;
  isTerminal: boolean;
}
interface CreateOrderFacade {
  submit(payload: CreateOrderInput): Promise<Order>;   // com idempotência e retentativas acima
  phase: 'idle' | 'sending' | 'verifying' | 'failed';
  error: AppError | null;
}
```

- `useQuery(orderQueries.detail(id))` com `refetchInterval: (q) => q.state.data?.status === 'pending' ? 5000 : false` (fallback de polling).
- `orders.events.ts`: `order.updated` → se `version` maior, `setQueryData` com o novo status; ao virar `confirmed`: invalida `['cart', scope]`, remove tentativa e rascunho, anuncia "Pagamento confirmado"; ao virar `rejected`: anuncia motivo.
- Reconexão do socket (SPEC-16) invalida pedidos `pending` ativos.
- Nunca deriva "confirmado" no cliente: só exibe o recibo quando `GET /orders/:id` ou `order.updated` disser `confirmed`.

## Tela `/pedidos/$orderId`

| Estado | Desktop | Mobile |
| --- | --- | --- |
| `pending` | `TransactionReceipt variant="pending"`: spinner (estático com movimento reduzido), "Aguardando confirmação na rede Ethereum", ID do pedido, carteira, total; texto "Você pode fechar esta página; o pedido continua sendo processado." | tela cheia, mesmo conteúdo |
| `confirmed` | `Dialog` aberto sobre a página (como no Figma): ícone "THANK YOU", "Seus NFTs agora estão na sua carteira", faixa ID da transação `0xA91F…E82C` (copiar), Data, Total, Carteira; "Detalhes da transação" (NFTs, Edições, Subtotal), Taxa de rede, Total, nota "Transação confirmada na Ethereum…", "Ver no Etherscan", barra laranja na base. Fechar → `/` | página em 1 coluna (sem frame no Figma) |
| `rejected` | `variant="rejected"`: ícone de erro + texto, motivo ("Saldo insuficiente na carteira"), "Seus itens continuam no carrinho", "Tentar novamente" → `/checkout/pagamento`, "Voltar ao carrinho" | idem |
| 403/404 | mensagem específica ("Este pedido não pertence à sua conta" / "Pedido não encontrado") | idem |

- "Ver no Etherscan": transações são simuladas; abre `Dialog` "Transação simulada" com hash, rede, bloco e status e o aviso de que não há registro em rede real (comportamento coerente, sem link quebrado).
- O recibo lê **somente** o `Order` (snapshot); alterações posteriores do catálogo não o afetam.

## Storybook

`TransactionReceipt` (Confirmed, Pending, Rejected, Mobile), `SimulatedTxDialog`, `Pages/OrderStatus` (Pending, Confirmed, Rejected, Forbidden).

## Testes unitários

- `facades/orders/attempt-store.test.ts`: mesmo payload → mesma chave; payload diferente → chave nova; hash canônico independe da ordem das propriedades; isolado por `userId`.
- `facades/orders/use-create-order.test.tsx` (MSW node, fake timers):
  - duplo `submit` simultâneo → 1 requisição;
  - cenário `order-timeout`: 1ª tentativa estoura, 2ª com a mesma chave recebe o mesmo pedido (`Idempotent-Replayed`), banco com **1** pedido;
  - `QUOTE_OUTDATED` devolve a nova cotação para a facade de checkout e não retenta;
  - `IDEMPOTENCY_CONFLICT` nunca acontece em uso normal (teste de regressão: mudar cotação gera chave nova).
- `facades/orders/orders.events.test.ts`: `order.updated` confirmado invalida carrinho e é terminal; evento `pending` com versão menor depois de `confirmed` é ignorado; evento de outro usuário ignorado.
- `mocks/db/services/checkout.test.ts`: confirmação remove só as quantidades compradas (carrinho com 3 unidades, compra de 2 → resta 1; item adicionado depois da cotação permanece); recusa libera estoque e não toca o carrinho; snapshot não muda quando o preço do NFT muda depois.
- `components/marketplace/checkout/transaction-receipt.test.tsx`: cada variante com textos e papéis corretos; valores vindos do snapshot.

## Testes E2E

`specs/06-compra-completa.spec.ts` (§9.6): catálogo → detalhe → carrinho → login → pagamento → conectar → revisar → confirmar → pendente → (relógio) confirmado → recibo com itens, taxa e total iguais à cotação; carrinho sem os itens comprados; refresh do recibo mantém; `mocks.updateNft` depois não altera o recibo.

`specs/07-falhas-pagamento.spec.ts` (§9.7):

1. `payment-rejected` → tela de recusa; itens continuam no carrinho; "Tentar novamente" volta ao pagamento.
2. Clique duplo/triplo em "Confirmar compra" → `mocks.state().orders.length === 1`.
3. `order-timeout` → "Verificando seu pedido…" → mesmo pedido recuperado; 1 pedido no banco.
4. Timeout + refresh antes da resposta → ao voltar, o mesmo pedido é recuperado.

`specs/10-eventos.spec.ts` (§9.10, parte pedido):

1. `payment-slow` + `mocks.dropSocket()` com pedido pendente → banner offline → `mocks.resolveOrder(id,'confirmed')` durante a queda → ao reconectar, recibo confirmado (reconciliação REST).
2. Pedido pendente + refresh da página → continua pendente, sem novo pedido; confirmação chega e é exibida.
3. `mocks.replayLastEvent('order.updated')` após confirmação → nada muda; evento antigo `pending` não regride.
4. Cenário `forbidden` / pedido de ana acessado por bruno → mensagem de acesso negado.

## Critérios de aceite

- [ ] Confirmação só exibida com `confirmed` vindo da simulação.
- [ ] Nenhum cenário (clique repetido, timeout, refresh, reconexão) cria pedido duplicado — verificado pelo estado do mock.
- [ ] Recibo é snapshot imutável.
- [ ] Após confirmação, só itens/quantidades comprados saem do carrinho; em falha, nada sai.

## Notas de implementação (29/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Pasta | `facades/order` virou `facades/orders` (nome da spec); `ensureOrderDetail` virou `loadOrder`, que devolve `ok`, `not-found` ou `forbidden` | A rota mostra a mensagem certa para 403 e 404 |
| Timeout do pedido | `useCreateOrder` aplica o próprio timeout (`AbortController`, `VITE_HTTP_TIMEOUT_MS`) e o converte em `TIMEOUT` | Vale em qualquer adaptador HTTP e responde ao relógio falso dos testes (o XHR do MSW em Node ignora `timeout`; no navegador, `page.clock` controla) |
| Tentativa | `localStorage['kurio:checkout-attempt:<userId>']` gravada **antes** do envio; hash canônico via `lib/canonical.ts` (o mesmo dos mocks, movido para `lib`) | Refresh no meio do envio recupera o mesmo pedido |
| Erros | `TIMEOUT`/`NETWORK_ERROR`: retentativas 1s/2s/4s e depois `failed` com "Tentar novamente" (mesma chave). Erros definitivos descartam a tentativa (o próximo corpo terá chave nova); sessão expirada mantém a tentativa para depois do login | Nunca cria outra compra; nunca reenvia um corpo morto |
| Rascunho | Sai na **confirmação** (não mais na criação, como na SPEC-17) | Após recusa, "Tentar novamente" volta ao pagamento com os dados preenchidos |
| Efeitos de terminal | `finalizeOrder` (evento ou consulta REST): confirma → recarrega carrinho e apaga rascunho; ambos → apagam a tentativa; anúncio só se a pessoa acompanhou o pendente; deduplicado por `QueryClient` | O evento e a consulta de 5s podem ver a mesma mudança |
| Eventos | `registerOrderEffects` no `RealtimeProvider`; versão menor/igual ou pedido já terminal são ignorados | Confirmado e recusado não regridem |
| Recibo | `TransactionReceipt` lê só o `Order`; confirmado no desktop em `Dialog` (fechar → `/`), no mobile como página; "Ver no Etherscan" abre `SimulatedTxDialog` (hash, rede, bloco derivado do hash, status, aviso) | Como na spec, sem link quebrado |
| Placeholders | `pages/placeholders.tsx` e `pages/shared/placeholder-page.tsx` removidos | Última tela provisória substituída |
| Stories de página | `.storybook/helpers/orders.ts` grava pedidos com id fixo no banco simulado | A rota precisa do id antes de renderizar |
| E2E timeout + refresh | O servidor simulado conta "1ª resposta" em memória: depois do refresh, o reenvio também fica sem resposta, estoura e a retentativa recupera o pedido (teste usa `page.clock`) | Comportamento correto do cliente; o teste confere 1 pedido no banco |
