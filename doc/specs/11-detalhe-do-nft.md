# SPEC-11 — Detalhe do NFT

> Depende de: 10 · Desbloqueia: 12, 13

## Objetivo

Tela de detalhe com galeria, informações, seleção de edição, quantidade com limite, favoritar e compra, suportando acesso direto, NFT inexistente e edição indisponível (§3 "Detalhes do NFT", §9.2).

## Rota

`/nft/$nftId` com search `edicao?` (id da edição selecionada, para link direto e refresh).

```ts
loader: async ({ context, params }) => {
  try { await context.queryClient.ensureQueryData(nftQueries.detail(params.nftId)); }
  catch (e) { if (e instanceof AppError && e.code === 'NFT_NOT_FOUND') throw notFound(); throw e; }
},
notFoundComponent: NftNotFound,   // "NFT não encontrado" + "Voltar ao catálogo" + sugestões do catálogo
head: ({ loaderData }) => ({ meta: [{ title: `${name} — Kurio` }, { name: 'description', content: … }] }),
```

Erros transitórios (503/rede) mostram `ErrorState` com "Tentar novamente" dentro do layout, não a página 404.

## Facade (`src/facades/nft/`)

```ts
interface NftDetailFacade extends Facade<NftDetail> {
  selectedEdition: Edition | undefined;
  selectEdition(id: Edition['id']): void;          // atualiza ?edicao com replace
  quantity: number;
  setQuantity(n: number): void;                     // clamp em [1, maxQuantity]
  maxQuantity: number;                              // min(available, maxPerOrder) − já no carrinho daquela edição
  inCartQuantity: number;
  canBuy: boolean;                                  // edição disponível e maxQuantity ≥ 1
  unavailableReason: 'sold-out' | 'cart-limit' | null;
  addToCart(): Promise<void>;                       // via useCartFacade (SPEC-13)
  buyNow(): Promise<void>;                          // addToCart + navega /carrinho
}
```

- Edição padrão: `?edicao` se válida e disponível; senão a primeira disponível; se todas esgotadas, nenhuma selecionada e `canBuy = false`.
- `?edicao` apontando para edição esgotada: mantém selecionada, mostra "Esta edição está esgotada" e desabilita compra (estado "edição indisponível").
- Ao trocar de edição, a quantidade volta para 1.
- Quando `nft.updated` chega (SPEC-16) e reduz o estoque abaixo da quantidade escolhida, a quantidade é ajustada e anunciada.
- "Mais desta coleção": `catalogQueries.list({ collections: [slug], exclude: id, pageSize: 5 })`.

## Layout

### Desktop

Breadcrumb Início / Mercado / {nome}. Duas colunas:

- `NftGallery`: 4 miniaturas verticais (botões com `aria-label="Imagem 2 de 4"` e `aria-pressed`), arte principal (`<img>` com `alt` descritivo, `width/height`, `fetchpriority="high"`), botão lupa abre `Dialog` com zoom.
- `NftPurchasePanel`: nome (`h1`), `PriceTag`, `RatingStars` ("19 avaliações de colecionadores"), "Sobre este NFT", `EditionSelector` (1/1, 1/10, 1/50, ABERTA; esgotada com texto "Esgotada" e `disabled`), `QuantityStepper` + texto "Máx. 3 por pedido" / "2 já no seu carrinho", COMPRAR (primário), Adicionar ao carrinho (outline com ícone), Favoritar (outline com coração, `aria-pressed`), `NftMetaList` (ID do token, Coleção, Atributos), `ShareLinks` (LinkedIn, e-mail, X, copiar link).

Abaixo: `NftDetailsTabs` ("Detalhes do NFT" com Rede, Contrato `0x7A42…19E8` com copiar e "Contrato inteligente ERC-721 verificado", Direitos autorais; "Avaliações de colecionadores (19)" com lista estática vinda do detalhe) e carrossel "Mais desta coleção" (5 `NftCard` compact, setas e indicadores acessíveis).

### Mobile

`MobileTopBar` sobre a arte em tela cheia (voltar e favoritar); painel inferior arredondado com nome, pill "★ 4.8 (19)", descrição (expandir "Ler mais"), Edição, metadados; barra fixa inferior com "Qtd." + stepper, preço, "Comprar NFT" e botão circular de carrinho (`aria-label="Adicionar ao carrinho"`). A barra fixa não cobre conteúdo (padding-bottom no container) e respeita `safe-area-inset-bottom`.

## Componentes (`components/marketplace/product`)

`NftGallery`, `NftPurchasePanel`, `RatingStars` (`compact`), `EditionSelector`, `QuantityStepper` (`value`, `min`, `max`, `onChange`, `disabled`; − desabilitado no mínimo, + no máximo; input numérico editável com validação; `aria-label="Quantidade"`, botões "Diminuir"/"Aumentar"), `NftMetaList`, `ShareLinks`, `NftDetailsTabs`, `NftDetailSkeleton`, `NftNotFound`.

## Estados

| Estado | UI |
| --- | --- |
| Carregando | `NftDetailSkeleton` com as mesmas proporções (galeria quadrada, painel com linhas) |
| NFT inexistente | 404 específico |
| Edição esgotada | toggle desabilitado com texto; se selecionada via URL, alerta + compra desabilitada |
| Limite atingido | + desabilitado e texto "Você atingiu o limite desta edição" |
| Adicionando | botão `loading`; sucesso → toast "Adicionado ao carrinho" com ação "Ver carrinho" |
| Conflito de estoque (409) | toast de erro com o disponível atual e refetch do detalhe |

## Storybook

`NftGallery` (troca de miniatura com `play`), `NftPurchasePanel` (Default, SoldOutEdition, CartLimit, Adding, Mobile), `EditionSelector` (Default, SoldOutEdition), `QuantityStepper` (Default, AtMin, AtMax, Disabled), `RatingStars` (Default, Compact), `ShareLinks`, `NftDetailsTabs`. `Pages/NftDetail`: Desktop, Mobile, Loading, NotFound, ServerError.

## Testes unitários

- `facades/nft/edition-rules.test.ts` (funções puras): seleção padrão (URL válida, URL esgotada, todas esgotadas); `maxQuantity = min(available, maxPerOrder) − inCart`; `unavailableReason` em cada caso.
- `facades/nft/use-nft-detail-facade.test.tsx` (MSW node): 404 vira `NFT_NOT_FOUND`; `addToCart` envia edição e quantidade corretas; 409 de estoque dispara refetch do detalhe.
- `components/marketplace/product/quantity-stepper.test.tsx`: − desabilitado em `min`, + em `max`; digitar valor acima do máximo faz clamp e anuncia; setas ↑/↓ alteram; não aceita decimais/negativos.
- `components/marketplace/product/edition-selector.test.tsx`: setas do teclado pulam esgotadas; nome acessível inclui "Esgotada".
- `components/marketplace/product/nft-gallery.test.tsx`: `aria-pressed` na miniatura ativa; `alt` presente.

## Testes E2E

`specs/02-detalhe.spec.ts` (§9.2):

1. Acesso direto a `/nft/emerald-ape-042` (com refresh) → nome, preço 1.19 ETH, edição 1/50 selecionável.
2. `/nft/nao-existe` → "NFT não encontrado" e link de volta ao catálogo.
3. `?edicao=1-1` com edição esgotada → alerta e compra desabilitada.
4. Limite de quantidade: + desabilita no máximo; com itens no carrinho, o máximo considera o que já está no carrinho.
5. Navegação catálogo → detalhe → voltar preserva filtros e página do catálogo.
6. `@mobile`: barra fixa com stepper, "Comprar NFT" leva ao carrinho com o item.

## Critérios de aceite

- [ ] Acesso direto e refresh funcionam; 404 específico para NFT inexistente.
- [ ] Edição indisponível e limite de quantidade respeitados na UI e na API.
- [ ] Galeria, abas e carrossel operáveis por teclado.

## Notas de implementação (28/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Carregando | O loader continua esperando o detalhe (404 e título da aba dependem dele); `pendingComponent: NftDetailSkeleton` com `pendingMs: 300` | Sem flash em rede rápida; skeleton com as proporções da tela em rede lenta |
| Erro transitório | 503/rede caem no componente de erro da rota, dentro do layout, com "Tentar novamente"; só `NFT_NOT_FOUND` vira 404 | Não confundir falha temporária com NFT inexistente |
| Carrinho | `useAddToCart` mínimo em `facades/cart` (grava o carrinho devolvido no cache) e `useCartDetail` para o "já no seu carrinho" | A SPEC-13 amplia no `useCartFacade` sem refazer o detalhe |
| Conflito de estoque | `AVAILABILITY_CONFLICT`/`EDITION_SOLD_OUT` → toast com o disponível atual e revalidação do detalhe e do carrinho | Tela volta a refletir o estoque real |
| Quantidade | Guardada por edição (trocar de edição volta para 1); sempre limitada ao máximo atual; queda de estoque abaixo do escolhido é anunciada | Mesma regra para refetch hoje e para `nft.updated` na SPEC-16 |
| Edição padrão | Primeira disponível (1/10 no Emerald Ape), como pede a regra da spec | O Figma mostra 1/50 marcada; `?edicao=1-50` reproduz a tela |
| Favoritar | Botão só aparece com `onFavorite` (SPEC-12) | Nunca simular sucesso |
| Mobile | Barra fixa com preço e quantidade empilhados à esquerda e "Comprar NFT" + carrinho à direita | Em uma linha só não cabia em 390px (achado medindo a largura no navegador) |
| Toasts no mobile | `mobileOffset` acima das barras inferiores | O toast "Adicionado ao carrinho" cobria a barra de compra e bloqueava o toque (achado no E2E) |
| Edição esgotada | `ToggleGroupItem` com nome acessível "1/1 Esgotada" | O texto em duas linhas gerava "1/1Esgotada" |
| Voltar no mobile | Sem histórico no app (acesso direto), "voltar" leva à Início | Antes não fazia nada |
| Layout | Trilhas das grades em `minmax(0,1fr)` no carrossel "Mais desta coleção" | As imagens de 640px alargavam a página no mobile |
