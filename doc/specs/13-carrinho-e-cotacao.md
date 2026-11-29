# SPEC-13 — Carrinho e cotação

> Depende de: 11 · Desbloqueia: 16, 17

## Objetivo

Carrinho com inclusão, alteração e remoção respeitando disponibilidade por NFT e edição, persistência após refresh, preservação dos itens do visitante ao autenticar, cupom e resumo de valores vindo da cotação da API com precisão decimal. Atende §3 "Carrinho", §5 (Carrinho, Cotação) e teste §9.5.

## Modelo

- O carrinho vive no servidor simulado. Visitante é identificado por `X-Cart-Token` (uuid em `localStorage['kurio:cart-token']`); usuário autenticado pelo token de sessão.
- Ao autenticar: `POST /cart/merge { guestCartToken }` soma as linhas (mesma NFT + edição somam quantidade, limitada ao estoque; o que não couber volta em `issues` e é anunciado), depois o token de visitante é renovado.
- Linha = NFT + edição. Quantidade inteira ≥ 1. Remover = `DELETE` (não existe quantidade 0).
- `CartItem.issues` sinaliza `PRICE_CHANGED` (preço atual ≠ `priceAtAdd`), `INSUFFICIENT_AVAILABILITY` e `EDITION_SOLD_OUT`.

## Contratos

| Método e rota | Corpo | Resposta / erros |
| --- | --- | --- |
| `GET /cart` | — | `Cart` |
| `POST /cart/items` | `{ nftId, editionId, quantity }` | `Cart`; 409 `AVAILABILITY_CONFLICT` (`details.available`), 409 `EDITION_SOLD_OUT`, 404 |
| `PATCH /cart/items/:itemId` | `{ quantity }` | `Cart`; 409 como acima; 422 quantidade inválida |
| `DELETE /cart/items/:itemId` | — | `Cart` |
| `PUT /cart/coupon` | `{ code }` | `Cart`; 422 `COUPON_INVALID` / `COUPON_EXPIRED` |
| `DELETE /cart/coupon` | — | `Cart` |
| `POST /cart/merge` | `{ guestCartToken }` | `Cart` |
| `POST /quotes` | `{ network }` | `Quote` (do carrinho atual) |

Cotação: `subtotal = Σ unitPrice × qty`; `discount` pelo cupom (percentual em bps ou fixo, nunca maior que o subtotal); `networkFee` por rede; `total = subtotal − discount + networkFee`. Tudo calculado no mock com `lib/eth` e devolvido como string.

## Facades

### `useCartFacade` (`src/facades/cart/`)

```ts
interface CartFacade extends Facade<Cart> {
  itemCount: number;                                   // header
  addItem(input: AddCartItemInput): Promise<void>;
  updateQuantity(itemId: string, quantity: number): Promise<void>;
  removeItem(itemId: string): Promise<void>;
  undoRemove(): Promise<void>;                         // re-adiciona o último removido (toast "Desfazer")
  applyCoupon(code: string): Promise<void>;
  removeCoupon(): Promise<void>;
  couponError: AppError | null;
  pending: { add: boolean; update: Record<string, boolean>; remove: Record<string, boolean>; coupon: boolean };
  hasBlockingIssues: boolean;                          // estoque insuficiente/esgotado bloqueia checkout
}
```

- Key `['cart', scope]`, `staleTime: 0`. Toda mutation responde com o `Cart` atualizado → `setQueryData` (sem refetch extra) e invalida a cotação.
- Alteração de quantidade com debounce de 400ms por linha (stepper clicado várias vezes envia só o valor final) e atualização otimista da quantidade com rollback em 409 (mostrando o disponível).
- Remoção: imediata, com toast "Removido · Desfazer" (5s).

### `useQuoteFacade` (`src/facades/quote/`)

```ts
interface QuoteFacade extends Facade<Quote> {
  network: Network;                // do carrinho: rede padrão 'ethereum'; no checkout vem da carteira (SPEC-17)
  setNetwork(n: Network): void;
  isStale: boolean;                // marcado por eventos (SPEC-16) até a próxima cotação chegar
}
```

- Key `['cart', scope, 'quote', cart.version, network]`: qualquer mudança do carrinho gera nova cotação; cotações antigas nunca sobrescrevem a nova.
- `enabled: cart.items.length > 0`.

## UI

### Desktop (`/carrinho`)

1. Breadcrumb Início / Mercado / Carrinho; título "Carrinho de NFTs".
2. Tabela (`Table` semântica com `caption` sr-only): NFTs (miniatura, nome, ID do token, edição), Preço, Edições (stepper), Total da linha, lixeira (`aria-label="Remover Emerald Ape #042"`).
3. Coluna "Resumo da carteira" (`OrderSummary`): `PromoCodeInput` (aplicado mostra chip com código e "Remover"); Subtotal; Desconto do lançamento; Taxa de rede ("Taxa estimada · Ethereum"); Total; "Conectar e finalizar" (vai para `/checkout/pagamento`; desabilitado com motivo se `hasBlockingIssues`); link "Continuar explorando".
4. "Colecionadores também viram": carrossel com `catalogQueries.list({ tab: 'trending', pageSize: 5 })`.

### Mobile

Título com voltar; lista de `CartItemRow` variante card (arte, nome, "Edição: 1/50", preço, stepper e botão remover visível — o Figma não tem espaço, comentário #16: adicionar ícone de lixeira compacto no canto do card); `OrderSummary` fixo no rodapé (colapsável: total + "Conectar e finalizar"; expande para ver detalhes e cupom em formato pill).

### Linhas com problema

- `PRICE_CHANGED`: badge "Preço atualizado" + preço anterior riscado + texto sr-only.
- `INSUFFICIENT_AVAILABILITY`: alerta na linha "Restam 2 unidades" + botão "Ajustar para 2".
- `EDITION_SOLD_OUT`: alerta "Edição esgotada" + "Remover".

### Estados

| Estado | UI |
| --- | --- |
| Carregando | skeleton de 3 linhas + skeleton do resumo (mesma altura) |
| Vazio | "Seu carrinho está vazio" + "Explorar NFTs" |
| Erro | `ErrorState` com retry; resumo oculto |
| Cotação carregando/atualizando | valores anteriores com `aria-busy` e shimmer só nos números |
| Cupom inválido/expirado | erro no campo ligado por `aria-describedby`; foco permanece no input |

Valores monetários exibidos exatamente como a cotação retornou (com `formatEth`); o cliente nunca soma para exibir total.

## Storybook

`CartItemRow` (Row, Card, PriceChanged, InsufficientAvailability, SoldOut, Updating), `OrderSummary` (Desktop, Mobile, WithPromoApplied, InvalidPromo, ExpiredPromo, Loading, BlockingIssues), `PromoCodeInput` (Default, Applied, Invalid, Submitting). `Pages/Cart`: Desktop, Mobile, Empty, Loading.

## Testes unitários

- `facades/cart/use-cart-facade.test.tsx` (MSW node):
  - adicionar → `setQueryData` com o carrinho da resposta, sem refetch; cotação invalidada (nova key por `version`);
  - 3 cliques rápidos em + → um único `PATCH` com quantidade final (fake timers);
  - 409 no `PATCH` → rollback para a quantidade anterior e erro com `available`;
  - remover + desfazer restaura a linha;
  - `applyCoupon('EXPIRADO')` → `couponError.code === 'COUPON_EXPIRED'`, carrinho intacto.
- `facades/cart/merge.test.tsx`: visitante com 2 itens + usuário com 1 igual → soma respeitando estoque; token de visitante renovado.
- `facades/quote/use-quote-facade.test.tsx`: resposta de cotação de `version` antiga não aparece após nova `version`; troca de rede refaz a cotação.
- `components/marketplace/checkout/order-summary.test.tsx`: exibe strings da cotação sem recalcular (fixture com valores "estranhos" como `0.016000000000000001`); CTA desabilitado com motivo acessível.
- `components/marketplace/checkout/promo-code-input.test.tsx`: Enter aplica; erro associado; "Remover" chama callback.

## Testes E2E

`specs/05-carrinho.spec.ts` (§9.5):

1. Adicionar 2 NFTs (edições diferentes) → contador do header "2 itens"; tabela com valores; total = valor da cotação (26.846 ETH para o carrinho do Figma).
2. Alterar quantidade até o limite → + desabilitado; remover → linha some, "Desfazer" restaura.
3. Cupom `KURIO10` → desconto aplicado; `EXPIRADO` → mensagem de expirado; `XYZ` → inválido; remover cupom → desconto zerado.
4. Refresh mantém itens e cupom.
5. Visitante adiciona item → login como bruno → carrinho tem o item do visitante + o item prévio de bruno.
6. `@mobile`: resumo fixo, expandir, aplicar cupom.

## Critérios de aceite

- [ ] Disponibilidade por NFT e edição respeitada (UI + 409 tratado).
- [ ] Carrinho persiste após refresh e é preservado ao autenticar.
- [ ] Totais idênticos à resposta da API, sem perda de precisão.
- [ ] Cupom válido, inválido e expirado tratados.

## Notas de implementação (29/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Mutations | Toda resposta (`Cart`) vai direto para o cache com `setQueryData`; a cotação muda de key junto com `cart.version` | Sem refetch extra; cotação antiga nunca sobrescreve a nova |
| Quantidade | Otimista na hora; `PATCH` com debounce de 400ms por linha (só o valor final); 409 volta ao valor de antes da sequência e avisa o disponível; sair da tela com alteração pendente envia na hora | Stepper clicado várias vezes = uma requisição |
| Respostas fora de ordem (quantidade) | Só a resposta mais recente de cada linha é aplicada | Um `PATCH` lento não desfaz o seguinte |
| Remover | Otimista + toast "Removido do carrinho · Desfazer" por 5s; desfazer readiciona a mesma edição e quantidade | `notify` ganhou `duration` |
| Cotação | `useQuoteFacade`: key `['cart', scope, 'quote', version, network]`, `keepPreviousData` (valores anteriores com `aria-busy` e shimmer só nos números) | Totais sempre da API; o cliente não soma |
| Valores | `formatEth` (até 6 casas) com o valor completo no `title` quando truncado | `0.016000000000000001` aparece como `0.016 ETH` com o exato disponível |
| "26.846 ETH" do Figma | O carrinho do Figma tem um item de 24.45 ETH que não existe no catálogo simulado; o E2E confere o total exato da cotação para itens reais (2 × 1.19 + 0.016 = 2.396 ETH; com KURIO10, 2.158 ETH) | Mesma garantia: total idêntico à API, sem perda de precisão |
| Mobile | Resumo fixo no rodapé, colapsado (total + CTA), expande detalhes e cupom em pill | O detalhe colapsado vazava: a classe `grid` vencia o atributo `hidden` (achado na captura de tela) |
| Carrossel | `NftCarousel` compartilhado (detalhe e carrinho), sem região duplicada | A seção e o carrossel tinham o mesmo nome de marco (axe) |
| Storybook | Helper `.storybook/helpers/cart.ts` prepara o carrinho via API simulada (`beforeEach`) | Páginas não podem importar services, nem nas stories |
