# SPEC-04 — Contratos e domínio

> Depende de: 01 · Desbloqueia: 05, 06 e todas as features

## Objetivo

Definir em um só lugar (`src/contracts/`) os tipos de transporte, os schemas zod que validam respostas no cliente e constroem respostas nos mocks, o tratamento de valores em ETH e os envelopes de erro e de eventos. Atende "contratos tipados entre transporte, estado e interface" (§4) e §5.

## Estrutura

```text
src/contracts/
  common.ts        EthString, Id, Pagination, ImageRef, Network, ISODate
  errors.ts        ApiErrorBody, ErrorCode
  auth.ts          User, Session, LoginInput, RegisterInput
  nfts.ts          NftSummary, NftDetail, Edition, CatalogQuery, CatalogPage, Facets
  favorites.ts
  cart.ts          Cart, CartItem, AddCartItemInput, UpdateCartItemInput, CouponInput
  quotes.ts        Quote, QuoteItem, QuoteIssue, CreateQuoteInput
  orders.ts        Order, OrderStatus, CreateOrderInput
  profile.ts       Profile, UpdateProfileInput, ChangePasswordInput
  wallets.ts       Wallet, WalletsResponse, UpsertWalletInput, WalletConnection
  events.ts        RealtimeEvent, NftUpdatedEvent, OrderUpdatedEvent
  index.ts
src/lib/eth.ts     aritmética decimal de ETH
```

Cada arquivo exporta o schema (`NftSummarySchema`) e o tipo inferido (`type NftSummary = z.infer<typeof NftSummarySchema>`). Schemas de input são reaproveitados pelos formulários (`zodResolver`) e pelos handlers MSW (validação do corpo), para que cliente e servidor simulado validem do mesmo jeito.

## Valores em ETH (`src/lib/eth.ts`)

O enunciado exige strings decimais e precisão nos cálculos. Implementar sem dependência, com `bigint` em wei (18 casas):

```ts
export type EthString = string & { readonly __brand: 'EthString' };
export const EthStringSchema = z.string().regex(/^\d+(\.\d{1,18})?$/).transform((v) => v as EthString);

export function toWei(v: EthString): bigint;
export function fromWei(w: bigint): EthString;            // sem zeros à direita desnecessários
export function add(a: EthString, b: EthString): EthString;
export function sub(a: EthString, b: EthString): EthString;
export function mul(a: EthString, qty: number): EthString; // qty inteiro, valida Number.isSafeInteger
export function percentOf(a: EthString, bps: number): EthString; // cupom em basis points, arredonda para baixo
export function compare(a: EthString, b: EthString): -1 | 0 | 1;
export function formatEth(v: EthString, opts?: { minDecimals?: number; maxDecimals?: number }): string; // "26.846 ETH"
```

- Usado pelos mocks para calcular cotação e pedido e pelo cliente apenas para exibir e comparar (ex.: preço anterior vs atual). Totais exibidos vêm sempre da API.
- Formatação: até 3 casas na UI (regra do descritivo), mas sem arredondar valores que a API mandou com mais casas: se houver mais, exibe até 6 e o valor completo no `title`/`aria-label`.
- Cobertura unitária obrigatória (≥ 90%), ver "Testes unitários" abaixo.

## Tipos comuns

```ts
export const NetworkSchema = z.enum(['ethereum', 'polygon', 'solana']);
export const ImageRefSchema = z.object({ src: z.string(), alt: z.string(), width: z.number(), height: z.number(), srcSet: z.string().optional() });
export const PageMetaSchema = z.object({ page: z.number().int().min(1), pageSize: z.number().int(), total: z.number().int(), totalPages: z.number().int() });
```

## Erros (`errors.ts`)

Todas as respostas de erro do servidor simulado seguem:

```json
{
  "error": {
    "code": "AVAILABILITY_CONFLICT",
    "message": "Restam apenas 2 unidades da edição 1/50.",
    "fieldErrors": { "quantity": ["Máximo de 2 unidades"] },
    "details": { "nftId": "emerald-ape-042", "editionId": "1-50", "available": 2 },
    "retryable": false,
    "requestId": "req_01H…"
  }
}
```

| HTTP | `code` | Quando |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Corpo malformado |
| 401 | `UNAUTHENTICATED` | Sem token |
| 401 | `SESSION_EXPIRED` | Token expirado/revogado |
| 401 | `INVALID_CREDENTIALS` | Login falhou |
| 403 | `FORBIDDEN` | Recurso de outro usuário |
| 404 | `NOT_FOUND`, `NFT_NOT_FOUND`, `ORDER_NOT_FOUND`, `ROUTE_NOT_FOUND` | Recurso inexistente |
| 409 | `EMAIL_TAKEN`, `USERNAME_TAKEN` | Conflito de cadastro/perfil |
| 409 | `AVAILABILITY_CONFLICT`, `EDITION_SOLD_OUT` | Quantidade acima do disponível |
| 409 | `QUOTE_OUTDATED` | Pedido com cotação diferente da atual (`details.quote` traz a nova) |
| 409 | `IDEMPOTENCY_CONFLICT` | Mesma chave com conteúdo diferente |
| 409 | `WALLET_REJECTED`, `WALLET_DISCONNECTED` | Simulação da carteira |
| 409 | `VERSION_CONFLICT` | Atualização com `version` antiga (perfil alterado em outra aba) |
| 410 | `QUOTE_EXPIRED` | Cotação vencida |
| 422 | `VALIDATION_ERROR`, `COUPON_INVALID`, `COUPON_EXPIRED`, `CURRENT_PASSWORD_INVALID` | Validação de negócio |
| 429 | `RATE_LIMITED` | Simulação de limite |
| 500 | `INTERNAL_ERROR` | Falha genérica |
| 503 | `SERVICE_UNAVAILABLE` | Falha transitória (`retryable: true`) |
| — | `NETWORK_ERROR`, `TIMEOUT`, `ABORTED`, `CONTRACT_MISMATCH` | Gerados no cliente (SPEC-05) |

## Modelos principais

```ts
// nfts.ts
Edition      = { id: '1-1' | '1-10' | '1-50' | 'open'; label: string; supply: number | null; available: number; maxPerOrder: number }
NftSummary   = { id; slug; name; tokenId; collection: { slug; name }; network; image: ImageRef;
                 price: EthString; oldPrice?: EthString; badge?: 'RARO'; rating: { value: number; count: number };
                 listedAt: ISODate; popularity: number; isNew: boolean; isTrending: boolean; version: number }
NftDetail    = NftSummary & { description; gallery: ImageRef[]; editions: Edition[];
                 attributes: { trait: string; value: string }[]; contract: { address; standard: 'ERC-721' | 'ERC-1155'; verified: boolean };
                 copyright: string; creator: { name; handle } }
CatalogQuery = { q?: string; collections?: string[]; networks?: Network[]; minPrice?: EthString; maxPrice?: EthString;
                 tab?: 'all' | 'new' | 'trending'; sort?: 'recent' | 'price_asc' | 'price_desc' | 'popular';
                 page?: number; pageSize?: number; exclude?: string }
CatalogPage  = { items: NftSummary[]; meta: PageMeta; facets: { collections: Facet[]; networks: Facet[]; priceRange: { min: EthString; max: EthString } } }

// cart.ts
CartItem     = { id; nftId; editionId; editionLabel; quantity: number; unitPrice: EthString; priceAtAdd: EthString;
                 available: number; nft: { name; tokenId; image: ImageRef; version: number };
                 issues: Array<{ code: 'PRICE_CHANGED' | 'INSUFFICIENT_AVAILABILITY' | 'EDITION_SOLD_OUT'; [k: string]: unknown }> }
Cart         = { id; owner: { type: 'guest' } | { type: 'user'; userId }; items: CartItem[]; coupon: { code } | null;
                 itemCount: number; version: number; updatedAt: ISODate }

// quotes.ts
Quote        = { id; hash; cartVersion: number; network; items: QuoteItem[]; subtotal; discount; networkFee; total;
                 coupon: { code; status: 'applied' | 'expired' | 'invalid'; amount: EthString } | null;
                 issues: QuoteIssue[]; issuedAt; expiresAt }

// orders.ts
OrderStatus  = 'pending' | 'confirmed' | 'rejected'
Order        = { id; number; status; version: number; createdAt; updatedAt; network;
                 wallet: { id; label; provider; address }; items: OrderItem[]  /* snapshot */;
                 subtotal; discount; coupon: { code; amount } | null; networkFee; total;
                 txHash: string | null; failureReason: string | null }
CreateOrderInput = { quoteId; quoteHash; walletId; network; collector: CollectorInput; note?: string }

// wallets.ts
Wallet       = { id; slot: 'primary' | 'secondary'; label; provider: 'metamask' | 'coinbase' | 'walletconnect';
                 address: string /* 0x + 40 hex */; network; ensName: string | null; sameAsPrimary?: boolean; updatedAt }
```

## Eventos (`events.ts`)

Todos os eventos de tempo real seguem o envelope (requisito "identidade estável, recurso afetado e versão"):

```ts
export const RealtimeEventBase = z.object({
  id: z.string().uuid(),                       // estável: reenvio do mesmo evento repete o id
  type: z.string(),
  resource: z.object({ type: z.enum(['nft', 'order']), id: z.string() }),
  version: z.number().int().positive(),        // versão do recurso APÓS a mudança
  occurredAt: z.string().datetime(),
  audience: z.discriminatedUnion('scope', [
    z.object({ scope: z.literal('public') }),
    z.object({ scope: z.literal('user'), userId: z.string() }),
  ]),
});

NftUpdatedEvent   = Base & { type: 'nft.updated';   data: { price: EthString; previousPrice: EthString; editions: { id; available }[] } }
OrderUpdatedEvent = Base & { type: 'order.updated'; data: { status: OrderStatus; txHash: string | null; failureReason: string | null } }
```

## Testes unitários

`src/lib/eth.test.ts`:

- `toWei`/`fromWei` ida e volta para `0`, `0.016`, `26.846`, `1.000000000000000001`, `12.30` (normaliza para `12.3`).
- `add('0.1', '0.2') === '0.3'` (o caso que quebra com `number`).
- `mul('1.19', 3) === '3.57'`; `mul` lança para quantidade não inteira, negativa ou acima de `MAX_SAFE_INTEGER`.
- `percentOf('26.83', 1000)` (10%) arredonda para baixo em wei.
- `sub` nunca retorna negativo sem sinalizar (lança `NegativeAmountError`).
- `compare` em valores com escalas diferentes (`'1.5'` vs `'1.50'` → 0).
- `formatEth`: `'26.846'` → `"26.846 ETH"`; `'0.0161234'` → exibe até 6 casas; locale não troca ponto por vírgula no valor ETH (decisão: ETH sempre com ponto, como no Figma).
- Teste de propriedade simples: 1.000 pares aleatórios com semente fixa, `sub(add(a, b), b) === a`.

`src/contracts/*.test.ts`:

- `EthStringSchema` rejeita `'1,19'`, `'-1'`, `'1e3'`, `''`, mais de 18 casas.
- `OrderSchema` rejeita status fora do enum; `RealtimeEventBase` exige `version` inteiro positivo e `id` uuid.
- Schemas de input dos formulários: mensagens em pt-BR (ex.: senha sem número → "A senha precisa ter ao menos um número").
- Para cada fixture (SPEC-06), `Schema.parse(fixture)` passa (garante que mocks e contratos não divergem).

## Notas de implementação (28/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| `EthString` | `z.string().regex(...).brand<'EthString'>()` + construtor `eth('1.19')` (lança se inválido) | Com zod 4, `.brand()` mantém entrada = string (mocks montam respostas sem cast) e tipa a saída |
| `lib/eth.ts` além da spec | `sum`, `normalizeEth`, `isZero`, `minEth`, `parseEthInput` (aceita vírgula, para o filtro de preço), `isEthTruncated` + `formatEthFull` (valor completo no `title`) | Usos previstos nas SPECs 06, 10 e 13 |
| `formatEth` muito pequeno | `'0.0000001'` vira `"< 0.000001 ETH"`, nunca `"0 ETH"` | Truncar para zero esconderia um valor real |
| Coerência de totais | `QuoteSchema` e `OrderSchema` conferem linha = preço × qtd, subtotal = Σ linhas, desconto ≤ subtotal, total = subtotal − desconto + taxa (`contracts/totals.ts`) | Resposta incoerente vira `CONTRACT_MISMATCH` (SPEC-05) em vez de total errado na tela |
| Campos compartilhados | `contracts/fields.ts`: e-mail, usuário, nome, senha (+ `PASSWORD_REQUIREMENTS` para a UI), ENS, endereços, observação | Mesmas regras e mensagens em cadastro, perfil, pagamento e carteiras |
| ENS | Aceita subdomínios (`nova.kurio.eth`, como no Figma), 3–63 caracteres; completa `.eth` e normaliza para minúsculas | A regra original (`[a-z0-9-]{3,32}`) rejeitava o exemplo do próprio Figma |
| Endereço de carteira | Validado por rede: `0x` + 40 hex (EVM) ou base58 (Solana); ENS só em EVM | Solana não usa endereço `0x`. SPEC-15 atualizada |
| Formulário × corpo da API | `RegisterFormSchema`/`RegisterInputSchema` e `ChangePasswordFormSchema`/`ChangePasswordInputSchema` | Confirmação de senha é só do formulário |
| Erros | `SERVER_ERROR_STATUS` (código → HTTP), `RETRYABLE_ERROR_CODES`, `isServerErrorCode` | Mocks montam respostas e a SPEC-05 decide retry a partir do mesmo mapa |
| Pedido | `number` legível, `TxHashSchema` (0x + 64 hex); confirmado exige `txHash`, recusado exige `failureReason`; headers `Idempotency-Key`/`Idempotent-Replayed` exportados | Regras da SPEC-18 no contrato |
| Eventos | `nft.updated` só com audiência pública; `order.updated` só para um usuário; recurso precisa casar com o tipo; `resourceKey()` | Isolamento por usuário garantido já na validação (SPEC-16) |
| Extras | `NftDetail.reviews`, `FeaturedResponseSchema`, `FavoritesResponseSchema`, `HealthResponseSchema`, `NewsletterInputSchema`, `AvatarFileSchema` (tipo e 2 MB) | Usados nas SPECs 03, 06, 10, 11, 12, 14 |
| zod 4 | `.safeExtend()` para estender schema com refinamento (`NftDetailSchema`) | `.extend()` não estende schemas refinados |
| Amostras de teste | `src/test/contract-samples.ts` (válidas por contrato) e `src/test/zod-helpers.ts` | Cada teste altera só o campo testado |
| Pendente | "`Schema.parse(fixture)` para cada fixture" | As fixtures nascem na SPEC-06; o teste entra lá |
| Cobertura | Metas por pasta ativas no `vitest.config.ts`: `src/lib` e `src/contracts` ≥ 90% | SPEC-00 §5 |

## Critérios de aceite

- [ ] Nenhum tipo de transporte declarado fora de `src/contracts`.
- [ ] Testes unitários de `eth.ts` e dos schemas passando com cobertura ≥ 90%.
- [ ] `src/services/api.ts` antigo (tipos `User`/`Post` do jsonplaceholder) removido.
- [ ] `lib/eth.ts` cobre soma, subtração, multiplicação por inteiro, percentual e formatação sem `number`.
- [ ] Schemas de input exportados para uso em formulários e handlers.
