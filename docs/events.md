# Eventos de tempo real

Eventos chegam por **Socket.IO** (`socket.io-client` no app). Com mocks, o servidor é simulado pelo MSW (`@mswjs/socket.io-binding` sobre o WebSocket interceptado, em `src/mocks/socket/`). O contrato é o mesmo para um servidor real: schemas em `src/contracts/events.ts`, validados no cliente antes de qualquer efeito.

## Conexão

- URL: `VITE_SOCKET_URL` (padrão `wss://realtime.kurio.mock`, que só existe para o MSW).
- Transporte: só `websocket` (o binding do MSW não suporta long-polling).
- Autenticação: o token da sessão vai na query do handshake (`?token=…`); sem token, a conexão é de visitante e só recebe eventos públicos.
- Cada sessão tem a própria conexão: login, logout, expiração ou troca de usuário fecham a anterior (com todos os listeners) e abrem outra.
- Reconexão automática (500 ms, até 5 s entre tentativas). Ao reconectar, o cliente **reconcilia com REST**: refaz as consultas ativas de NFTs, carrinho e pedidos. Eventos perdidos durante a queda não são reenviados.

## Envelope

Todo evento tem a mesma forma:

| Campo        | Tipo                                                 | Significado                                                          |
| ------------ | ---------------------------------------------------- | -------------------------------------------------------------------- |
| `id`         | uuid                                                 | Identidade do evento. Um reenvio do mesmo evento repete o `id`       |
| `type`       | `"nft.updated"` \| `"order.updated"`                 | Tipo                                                                 |
| `resource`   | `{ type: "nft" \| "order", id }`                     | Recurso afetado                                                      |
| `version`    | inteiro ≥ 1                                          | Versão do recurso **depois** da mudança (a mesma que o REST devolve) |
| `occurredAt` | ISO 8601                                             | Momento da mudança no servidor                                       |
| `audience`   | `{ scope: "public" }` \| `{ scope: "user", userId }` | Quem recebe                                                          |
| `data`       | objeto                                               | Específico do tipo                                                   |

## `nft.updated`

Preço ou disponibilidade de um NFT mudou. Público (todas as conexões).

```json
{
  "id": "0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e01",
  "type": "nft.updated",
  "resource": { "type": "nft", "id": "emerald-ape-042" },
  "version": 2,
  "occurredAt": "2026-07-29T15:00:00.000Z",
  "audience": { "scope": "public" },
  "data": {
    "price": "1.31",
    "previousPrice": "1.19",
    "editions": [{ "id": "1-50", "available": 11 }]
  }
}
```

Efeitos no app (`src/facades/realtime/register-nft-effects.ts`):

| Onde                 | Efeito                                                                                                                                                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catálogo e destaques | Preço e versão atualizados no cache, sem nova requisição                                                                                                                                                          |
| Detalhe aberto       | Preço, disponibilidade por edição e versão; aviso de preço ou de edição esgotada                                                                                                                                  |
| Carrinho             | Carrinho e cotação recarregados (o servidor recalcula os problemas de cada item); cotação em tela marcada como desatualizada até chegar a nova; aviso se o preço mudou ou se o estoque ficou abaixo da quantidade |
| Revisão do pedido    | Se o evento é posterior à cotação e muda preço ou estoque de um item, a revisão fica bloqueada até "Atualizar valores"                                                                                            |

Avisos aparecem no banner "Atualizações em tempo real" e são lidos por leitores de tela; o mesmo NFT em menos de 3 s gera um aviso só.

## `order.updated`

Status de um pedido mudou (pendente → confirmado ou recusado). Só para o dono do pedido (`audience.scope = "user"`).

```json
{
  "id": "5c2e9a4b-1d3f-4e6a-8b7c-0f9e8d7c6b5a",
  "type": "order.updated",
  "resource": { "type": "order", "id": "order-0007" },
  "version": 2,
  "occurredAt": "2026-07-29T15:00:03.000Z",
  "audience": { "scope": "user", "userId": "u-ana" },
  "data": {
    "status": "confirmed",
    "txHash": "0xa91f3b5c7d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3ee82c",
    "failureReason": null
  }
}
```

Efeitos no app (`src/facades/orders/orders.events.ts`): o status no cache do pedido é atualizado; confirmado → carrinho recarregado (o servidor já removeu as quantidades compradas), rascunho e tentativa do pagamento apagados, anúncio "Pagamento confirmado"; recusado → anúncio do motivo. Sem o pedido em cache, o cliente só marca os pedidos para buscar de novo.

## Garantias e não-garantias

|                       |                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| ✅ Validação          | Todo evento passa pelo schema zod; o que não bate é descartado (e logado)                                                                        |
| ✅ Duplicatas         | O cliente ignora `id` já visto (últimos 500, por sessão)                                                                                         |
| ✅ Eventos antigos    | O cliente ignora `version` menor ou igual à última conhecida do recurso (inclusive a que veio do REST)                                           |
| ✅ Isolamento         | Eventos de outro usuário ou de uma sessão anterior são descartados no cliente, além do filtro de audiência do servidor                           |
| ✅ Terminal           | Pedido confirmado ou recusado não volta para pendente                                                                                            |
| ❌ Ordem              | O servidor não garante ordem de entrega; o controle de versão resolve                                                                            |
| ❌ Entrega            | Não há reenvio de eventos perdidos durante uma queda; o cliente reconcilia via REST ao reconectar e, para pedidos pendentes, consulta a cada 5 s |
| ❌ Entre abas (mocks) | Com o MSW, cada aba tem o próprio "servidor": eventos não cruzam abas                                                                            |

## Controle (testes e demonstração)

Pelo painel de mocks ou por `window.__kurioMocks` (ver README): `nft.update(id, { price, editions })` emite `nft.updated`; `orders.resolve(id, outcome)` emite `order.updated`; `socket.drop()` derruba as conexões; `socket.setOffline(true)` recusa novas conexões; `socket.replayLast(type)` reenvia o último evento com o mesmo `id` (duplicata); `socket.emitStale(resourceId)` emite um evento com versão antiga.
