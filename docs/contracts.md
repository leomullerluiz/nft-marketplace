# Contratos REST

A API da Kurio é simulada no navegador pelo MSW (`src/mocks/handlers/`), mas segue contratos reais: os schemas zod de `src/contracts/` validam as entradas no servidor simulado e as respostas no cliente (`parseResponse`). Uma resposta fora do contrato vira `CONTRACT_MISMATCH` no cliente.

- **Base**: `VITE_API_BASE_URL` (padrão `/api`). Todos os caminhos abaixo são relativos a ela.
- **Formato**: JSON (`Accept: application/json`), exceto o upload de avatar (`multipart/form-data`).
- **Valores em ETH**: sempre string decimal (`"1.19"`), nunca número; até 18 casas.
- **Datas**: ISO 8601 em UTC (`"2026-07-29T15:00:00.000Z"`).
- O teste `src/mocks/handlers/contracts-doc.test.ts` falha se um endpoint dos handlers não estiver neste documento.

## Headers

| Header                          | Direção     | Quando                                                                        |
| ------------------------------- | ----------- | ----------------------------------------------------------------------------- |
| `Authorization: Bearer <token>` | requisição  | Rotas marcadas com 🔒 (o token vem de `POST /auth/login` ou `/auth/register`) |
| `X-Cart-Token: <uuid>`          | requisição  | Rotas do carrinho e da cotação de visitante (gerado e guardado pelo cliente)  |
| `X-Request-Id: <uuid>`          | ida e volta | Toda requisição; a resposta devolve o mesmo id (aparece nos erros)            |
| `Idempotency-Key: <uuid v4>`    | requisição  | Obrigatório em `POST /orders`                                                 |
| `Idempotent-Replayed: true`     | resposta    | `POST /orders` repetido com a mesma chave e o mesmo corpo                     |

## Erros

Toda resposta de erro tem o mesmo envelope:

```json
{
  "error": {
    "code": "AVAILABILITY_CONFLICT",
    "message": "Restam apenas 2 unidades da edição 1/50.",
    "fieldErrors": { "quantity": ["Máximo de 2 unidades"] },
    "details": { "nftId": "emerald-ape-042", "editionId": "1-50", "available": 2 },
    "retryable": false,
    "requestId": "9b2f4c1e-7a3d-4e8b-9c0f-1a2b3c4d5e6f"
  }
}
```

| HTTP | `code`                                                             | Quando                                                              |
| ---- | ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| 400  | `BAD_REQUEST`                                                      | Corpo malformado; `POST /orders` sem `Idempotency-Key`              |
| 401  | `UNAUTHENTICATED`                                                  | Rota 🔒 sem token                                                   |
| 401  | `SESSION_EXPIRED`                                                  | Token expirado ou revogado                                          |
| 401  | `INVALID_CREDENTIALS`                                              | Login com e-mail ou senha errados                                   |
| 403  | `FORBIDDEN`                                                        | Pedido de outro usuário (ou cenário `forbidden`)                    |
| 404  | `NOT_FOUND`, `NFT_NOT_FOUND`, `ORDER_NOT_FOUND`, `ROUTE_NOT_FOUND` | Recurso ou rota inexistente                                         |
| 409  | `EMAIL_TAKEN`, `USERNAME_TAKEN`                                    | Conflito de cadastro ou perfil                                      |
| 409  | `AVAILABILITY_CONFLICT`, `EDITION_SOLD_OUT`                        | Quantidade acima do disponível                                      |
| 409  | `QUOTE_OUTDATED`                                                   | Pedido com cotação diferente da atual (`details.quote` traz a nova) |
| 409  | `IDEMPOTENCY_CONFLICT`                                             | Mesma `Idempotency-Key` com corpo diferente                         |
| 409  | `WALLET_REJECTED`, `WALLET_DISCONNECTED`                           | Simulação da carteira                                               |
| 409  | `VERSION_CONFLICT`                                                 | `PATCH /me/profile` com `version` antiga                            |
| 410  | `QUOTE_EXPIRED`                                                    | Cotação vencida (`details.quote` traz uma nova)                     |
| 422  | `VALIDATION_ERROR`                                                 | Campos inválidos (`fieldErrors` por campo)                          |
| 422  | `COUPON_INVALID`, `COUPON_EXPIRED`, `CURRENT_PASSWORD_INVALID`     | Regras de negócio                                                   |
| 429  | `RATE_LIMITED`                                                     | Simulação de limite                                                 |
| 500  | `INTERNAL_ERROR`                                                   | Falha genérica (cenários `server-error`)                            |
| 503  | `SERVICE_UNAVAILABLE`                                              | Falha transitória, `retryable: true` (cenário `flaky`)              |
| —    | `NETWORK_ERROR`, `TIMEOUT`, `ABORTED`, `CONTRACT_MISMATCH`         | Gerados no cliente (`src/services/http/errors.ts`)                  |

## Endpoints

Legenda: 🔒 exige `Authorization`; 🛒 usa o carrinho do usuário logado ou, sem login, o do `X-Cart-Token`.

### Saúde

| Método e rota | Corpo | Sucesso                                                                       | Erros |
| ------------- | ----- | ----------------------------------------------------------------------------- | ----- |
| `GET /health` | —     | `200` `HealthResponse` `{ status: "ok", mocks: boolean, scenario: string[] }` | —     |

### Autenticação (`src/contracts/auth.ts`)

| Método e rota          | Corpo                                                         | Sucesso                             | Erros                                                           |
| ---------------------- | ------------------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------- |
| `POST /auth/register`  | `RegisterInput` `{ username, email, password, displayName? }` | `201` `AuthResponse`                | `422 VALIDATION_ERROR`, `409 EMAIL_TAKEN`, `409 USERNAME_TAKEN` |
| `POST /auth/login`     | `LoginInput` `{ email, password }`                            | `200` `AuthResponse`                | `401 INVALID_CREDENTIALS`, `422 VALIDATION_ERROR`               |
| `GET /auth/session` 🔒 | —                                                             | `200` `AuthResponse` (sessão atual) | `401 UNAUTHENTICATED`, `401 SESSION_EXPIRED`                    |
| `POST /auth/logout`    | —                                                             | `204`                               | — (idempotente)                                                 |

```json
// POST /auth/login → 200
{
  "user": {
    "id": "u-ana",
    "username": "ana",
    "email": "ana@kurio.dev",
    "displayName": "Ana Lima",
    "avatarUrl": null
  },
  "session": { "token": "tok_…", "expiresAt": "2026-07-29T15:30:00.000Z" }
}
```

### Catálogo (`src/contracts/nfts.ts`)

| Método e rota        | Corpo                                                                                                                                                                                                                       | Sucesso                                                                                            | Erros                  |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------- |
| `GET /nfts`          | query: `q`, `collections` (lista separada por vírgula), `networks`, `minPrice`, `maxPrice`, `tab` (`all`, `new`, `trending`), `sort` (`recent`, `price_asc`, `price_desc`, `popular`), `page`, `pageSize` (≤ 48), `exclude` | `200` `CatalogPage` `{ items: NftSummary[], meta: { page, pageSize, total, totalPages }, facets }` | `422 VALIDATION_ERROR` |
| `GET /nfts/featured` | —                                                                                                                                                                                                                           | `200` `FeaturedResponse` `{ featured: NftSummary, hero: NftSummary[] }`                            | —                      |
| `GET /nfts/:id`      | —                                                                                                                                                                                                                           | `200` `NftDetail` (edições, atributos, contrato, avaliações, `version`)                            | `404 NFT_NOT_FOUND`    |

```json
// GET /nfts/emerald-ape-042 → 200 (resumido)
{
  "id": "emerald-ape-042",
  "name": "Emerald Ape #042",
  "price": "1.19",
  "network": "ethereum",
  "editions": [
    { "id": "1-1", "label": "1/1", "supply": 1, "available": 0, "maxPerOrder": 1 },
    { "id": "1-50", "label": "1/50", "supply": 50, "available": 12, "maxPerOrder": 3 }
  ],
  "version": 1
}
```

### Favoritos (`src/contracts/favorites.ts`)

| Método e rota                    | Corpo | Sucesso                                             | Erros                      |
| -------------------------------- | ----- | --------------------------------------------------- | -------------------------- |
| `GET /me/favorites` 🔒           | —     | `200` `FavoritesResponse` `{ items: NftSummary[] }` | `401`                      |
| `PUT /me/favorites/:nftId` 🔒    | —     | `204` (idempotente)                                 | `401`, `404 NFT_NOT_FOUND` |
| `DELETE /me/favorites/:nftId` 🔒 | —     | `204` (idempotente)                                 | `401`                      |

### Carrinho (`src/contracts/cart.ts`)

Todas devolvem o `Cart` atualizado (`{ id, owner, items, coupon, itemCount, version, updatedAt }`); cada item traz `issues` (preço alterado, estoque insuficiente, esgotado).

| Método e rota                   | Corpo                                               | Sucesso                                           | Erros                                                                                            |
| ------------------------------- | --------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `GET /cart` 🛒                  | —                                                   | `200` `Cart`                                      | —                                                                                                |
| `POST /cart/items` 🛒           | `AddCartItemInput` `{ nftId, editionId, quantity }` | `200` `Cart` (soma à linha existente)             | `404 NFT_NOT_FOUND`, `409 AVAILABILITY_CONFLICT`, `409 EDITION_SOLD_OUT`, `422 VALIDATION_ERROR` |
| `PATCH /cart/items/:itemId` 🛒  | `UpdateCartItemInput` `{ quantity }`                | `200` `Cart`                                      | `404 NOT_FOUND`, `409 AVAILABILITY_CONFLICT`                                                     |
| `DELETE /cart/items/:itemId` 🛒 | —                                                   | `200` `Cart`                                      | — (idempotente)                                                                                  |
| `PUT /cart/coupon` 🛒           | `CouponInput` `{ code }`                            | `200` `Cart`                                      | `422 COUPON_INVALID`, `422 COUPON_EXPIRED`                                                       |
| `DELETE /cart/coupon` 🛒        | —                                                   | `200` `Cart`                                      | —                                                                                                |
| `POST /cart/merge` 🔒           | `MergeCartInput` `{ guestCartToken }`               | `200` `Cart` do usuário com os itens do visitante | `401`                                                                                            |

### Cotação (`src/contracts/quotes.ts`)

| Método e rota     | Corpo                                                             | Sucesso       | Erros                                   |
| ----------------- | ----------------------------------------------------------------- | ------------- | --------------------------------------- |
| `POST /quotes` 🛒 | `CreateQuoteInput` `{ network, purpose?: "summary" \| "review" }` | `200` `Quote` | `422 VALIDATION_ERROR` (carrinho vazio) |

A cotação é a **fonte de todos os valores exibidos** (subtotal, desconto, taxa de rede, total); o cliente nunca soma. `hash` muda sempre que preço, quantidade, cupom, taxa, total ou bloqueios mudam; `expiresAt` = emissão + 2 min. `purpose: "review"` marca a cotação da revisão do pedido (gatilho dos cenários `price-change-checkout` e `sold-out-checkout`).

```json
// POST /quotes → 200 (resumido)
{
  "id": "quote-12",
  "hash": "qh_8f3a91c2",
  "cartVersion": 3,
  "network": "ethereum",
  "items": [
    {
      "nftId": "emerald-ape-042",
      "editionId": "1-50",
      "quantity": 1,
      "unitPrice": "1.19",
      "lineTotal": "1.19",
      "available": 12
    }
  ],
  "subtotal": "1.19",
  "discount": "0",
  "networkFee": "0.016",
  "total": "1.206",
  "coupon": null,
  "issues": [],
  "issuedAt": "2026-07-29T15:00:00.000Z",
  "expiresAt": "2026-07-29T15:02:00.000Z"
}
```

### Pedidos (`src/contracts/orders.ts`)

| Método e rota        | Corpo                                                                                                                                                                   | Sucesso                                                                                             | Erros                                                                                                                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /orders` 🔒    | headers: `Idempotency-Key`; `CreateOrderInput` `{ quoteId, quoteHash, walletId, network, collector: { displayName, username, email, ensName?, referralCode? }, note? }` | `201` `Order` (`status: "pending"`); `200` + `Idempotent-Replayed: true` para a mesma chave e corpo | `400 BAD_REQUEST` (sem chave), `409 IDEMPOTENCY_CONFLICT`, `409 QUOTE_OUTDATED`, `409 AVAILABILITY_CONFLICT`, `410 QUOTE_EXPIRED`, `409 WALLET_DISCONNECTED`, `422 VALIDATION_ERROR` |
| `GET /orders` 🔒     | query: `status?` (`pending`, `confirmed`, `rejected`)                                                                                                                   | `200` `Order[]` do usuário                                                                          | `422 VALIDATION_ERROR`                                                                                                                                                               |
| `GET /orders/:id` 🔒 | —                                                                                                                                                                       | `200` `Order`                                                                                       | `403 FORBIDDEN`, `404 ORDER_NOT_FOUND`                                                                                                                                               |

Regras: mesma chave + mesmo corpo (hash canônico) devolve o mesmo pedido, no estado atual; o pedido é um **snapshot** (itens, preços, cupom, taxa, total, carteira) que não muda quando o catálogo muda. Na criação, o estoque é reservado. O pagamento simulado resolve depois (`payment.afterMs` do cenário): confirmado → remove do carrinho **só** as quantidades compradas; recusado → devolve o estoque e não toca no carrinho. Confirmado e recusado são terminais. Cada transição emite `order.updated` (ver [events.md](events.md)).

```json
// POST /orders → 201 (resumido)
{
  "id": "order-0007",
  "number": "KUR-000007",
  "status": "pending",
  "version": 1,
  "network": "ethereum",
  "wallet": {
    "id": "w-ana-primary",
    "label": "Principal",
    "provider": "metamask",
    "address": "0xA91F…E82C"
  },
  "items": [
    {
      "nftId": "emerald-ape-042",
      "editionId": "1-50",
      "editionLabel": "1/50",
      "name": "Emerald Ape #042",
      "quantity": 1,
      "unitPrice": "1.19",
      "lineTotal": "1.19"
    }
  ],
  "subtotal": "1.19",
  "discount": "0",
  "coupon": null,
  "networkFee": "0.016",
  "total": "1.206",
  "txHash": null,
  "failureReason": null
}
```

### Perfil (`src/contracts/profile.ts`)

| Método e rota          | Corpo                                                                                         | Sucesso                                                                                                   | Erros                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `GET /me/profile` 🔒   | —                                                                                             | `200` `Profile` (`displayName`, `username`, `email`, `ensName`, `walletNickname`, `avatarUrl`, `version`) | `401`                                                                                   |
| `PATCH /me/profile` 🔒 | `UpdateProfileInput` (campos do perfil + `version`)                                           | `200` `Profile` (`version + 1`)                                                                           | `409 VERSION_CONFLICT`, `409 EMAIL_TAKEN`, `409 USERNAME_TAKEN`, `422 VALIDATION_ERROR` |
| `PUT /me/avatar` 🔒    | `multipart/form-data` com `file` (PNG, JPEG ou WebP, ≤ 2 MB)                                  | `200` `AvatarResponse` `{ avatarUrl }`                                                                    | `422 VALIDATION_ERROR`                                                                  |
| `DELETE /me/avatar` 🔒 | —                                                                                             | `204`                                                                                                     | —                                                                                       |
| `POST /me/password` 🔒 | `ChangePasswordInput` `{ currentPassword, newPassword }` (a nova deve ser diferente da atual) | `204`                                                                                                     | `422 CURRENT_PASSWORD_INVALID`, `422 VALIDATION_ERROR`                                  |

### Carteiras (`src/contracts/wallets.ts`)

| Método e rota                                | Corpo                                                                                                                                         | Sucesso                                                                            | Erros                                                                                     |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `GET /me/wallets` 🔒                         | —                                                                                                                                             | `200` `WalletsResponse` `{ primary: Wallet \| null, secondary: Wallet \| null }`   | `401`                                                                                     |
| `PUT /me/wallets/primary` 🔒                 | `UpsertWalletInput` `{ label, provider, network, address, ensName? }` (endereço 0x em redes EVM, base58 em Solana; provedor × rede validados) | `200` `Wallet`                                                                     | `422 VALIDATION_ERROR`                                                                    |
| `PUT /me/wallets/secondary` 🔒               | `UpsertWalletInput` ou `{ sameAsPrimary: true }`                                                                                              | `200` `Wallet`                                                                     | `422 VALIDATION_ERROR`                                                                    |
| `DELETE /me/wallets/secondary` 🔒            | —                                                                                                                                             | `204`                                                                              | —                                                                                         |
| `POST /me/wallets/:walletId/connect` 🔒      | `ConnectWalletInput` `{ network }`                                                                                                            | `200` `WalletConnection` `{ walletId, network, status: "connected", connectedAt }` | `404 NOT_FOUND`, `409 WALLET_REJECTED` (cenário `wallet-refused`), `422 VALIDATION_ERROR` |
| `DELETE /me/wallets/:walletId/connection` 🔒 | —                                                                                                                                             | `204`                                                                              | —                                                                                         |

### Newsletter

| Método e rota      | Corpo                         | Sucesso | Erros                  |
| ------------------ | ----------------------------- | ------- | ---------------------- |
| `POST /newsletter` | `NewsletterInput` `{ email }` | `202`   | `422 VALIDATION_ERROR` |

## API de controle dos mocks (`/__mocks`)

Não faz parte do produto: é o controle da simulação usado pelo painel de mocks, pelos testes e por ferramentas externas. Mesmas operações de `window.__kurioMocks` (ver README).

| Método e rota                      | Corpo                   | Efeito                                                                                                          |
| ---------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GET /__mocks/state`               | —                       | Banco, log de requisições e eventos emitidos                                                                    |
| `POST /__mocks/reset`              | `{ scenario? }`         | Volta às fixtures (e ao cenário)                                                                                |
| `POST /__mocks/scenario`           | `{ name }`              | Troca o cenário sem resetar                                                                                     |
| `POST /__mocks/nfts/:id`           | `{ price?, editions? }` | Altera o NFT e emite `nft.updated`                                                                              |
| `POST /__mocks/orders/:id/resolve` | `{ outcome, reason? }`  | Resolve um pedido pendente e emite `order.updated`                                                              |
| `POST /__mocks/sessions/expire`    | `{ userId? }`           | Expira sessões                                                                                                  |
| `POST /__mocks/socket/:action`     | —                       | `drop` (derruba as conexões), `offline` / `online` (recusa ou aceita novas), `replay` (reenvia o último evento) |
