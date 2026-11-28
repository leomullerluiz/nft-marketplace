# Kurio (GreenMint) – Descritivo da Interface (Frontend React)

> Fonte: Figma "Frontend Challenge" › página "Marketplace de NFTs GreenMint" · levantamento em 28/11/2026

## Sumário

1. [Visão geral](#visão-geral)
2. [Design tokens](#design-tokens)
3. [Layout, grid e breakpoints](#layout-grid-e-breakpoints)
4. [Inventário de componentes](#inventário-de-componentes)
5. [Telas](#telas)
6. [Fluxos, estados e acessibilidade](#fluxos-estados-e-acessibilidade)
7. [Estrutura do Storybook](#estrutura-do-storybook)
8. [Pontos em aberto e inconsistências](#pontos-em-aberto-e-inconsistências)

---

## Visão geral

A aplicação é um marketplace de NFTs com 15 telas (9 desktop, 6 mobile), tema escuro único, tipografia monoespaçada (Roboto Mono) e acento laranja-cobre. O arquivo do Figma se chama "Marketplace de NFTs GreenMint", mas a marca desenhada nas telas é **Kurio** (wordmark "KURIO", copyright "© 2026 Kurio").

**Stack alvo:** React + TypeScript, Tailwind CSS, shadcn/ui (Radix por baixo), Storybook. Ícones no Figma usam o set *Iconly Curved*; no código, sugerimos `lucide-react` (padrão do shadcn) com mapeamento 1:1 ou SVGs próprios.

| Tela | Desktop (1440 px) | Mobile (414 px) | Rota sugerida |
| --- | --- | --- | --- |
| Início (catálogo) | Sim | Sim | `/` |
| Detalhes do NFT | Sim | Sim | `/nft/:id` |
| Carrinho de NFTs | Sim | Sim | `/carrinho` |
| Pagamento | Sim | Sim | `/checkout/pagamento` |
| Confirmação de Pedido | Sim (modal) | Não desenhada | `/checkout/confirmacao` |
| Login | Sim (modal) | Sim | `/entrar` |
| Cadastro | Sim (modal) | Sim | `/cadastro` |
| Perfil do Colecionador | Sim | Não desenhada | `/perfil` |
| Carteiras | Sim | Não desenhada | `/carteiras` |

Todo o conteúdo está em português (pt-BR); os nomes das camadas no Figma estão parcialmente em inglês (ex.: `Header With Divider`, `Product Grid`, `Footer`), o que ajuda a nomear os componentes no código. `Header` e `Footer` já são componentes (instâncias) no Figma.

---

## Design tokens

Os tokens vêm dos *Color styles* e *Text styles* publicados no arquivo (variáveis `color/*` e `font/family`). O tema é só escuro: as variáveis do shadcn devem ser definidas direto em `:root` (sem `.dark`), ou em `.dark` com `class="dark"` fixo no `<html>`.

### Cores (Color styles do Figma)

| Grupo | Token Figma | Hex | Uso observado |
| --- | --- | --- | --- |
| Color | Ink | `#140D0A` | Fundo da página (frame) |
| Color | Surface Card | `#241612` | Fundo de cards, sidebar de filtros, blocos |
| Color | Surface Raised | `#2F1D15` | Superfícies elevadas, hover, popovers |
| Color | Surface Dark | `#38220F` | Faixa do rodapé (linha da marca) |
| Color | Border | `#3F2319` | Divisórias, bordas de card |
| Color | Border Soft | `#55321F` | Bordas de inputs e chips |
| Color | Primary | `#D28A4C` | Botões primários, aba ativa, paginação ativa |
| Color | Primary Light | `#DD9A5F` | Hover do primário |
| Color | Primary Dark | `#C47B3E` | Pressed do primário |
| Color | Amber | `#E3A44E` | Estrelas de avaliação, destaques |
| Color | Secondary | `#B39463` | Texto/ícone secundário |
| Color | Foreground | `#F5F1EB` | Texto principal, títulos |
| Color | Background Elevated | `#FBFBFB` | Fundos claros (área da arte do NFT) |
| Color | Gray Light | `#EDEDED` | Neutro claro |
| Color | Success | `#00A66C` | Estados de sucesso (pedido confirmado) |
| Color | Error | `#ED1B2E` | Erros de formulário |
| Color | White / Black | `#FFFFFF` / `#000000` | Base |
| Text | Primary | `#F7F3EC` | Texto de alto contraste |
| Text | Secondary | `#CFB28C` | Descrições, metadados |
| Text | Accent | `#E89B55` | Preços em ETH, links, rótulos em destaque |
| Text | Coral | `#F0805F` | Asterisco de obrigatório, preço promocional, alertas |
| Logo | Orange | `#FF641A` | Logos de carteiras |
| Logo | Facebook | `#3B5999` | Login social |
| Logo | Google Blue / Green / Yellow | `#4086F4` / `#59C36A` / `#FFDA2D` | Login social |
| Logo | Blue / Light Blue / Indigo | `#4175DF` / `#03A9F4` / `#283593` | Logos de carteiras |

### Mapeamento para o shadcn (`globals.css`)

```css
:root {
  --background: #140D0A;        /* Ink */
  --foreground: #F5F1EB;        /* Foreground */
  --card: #241612;              /* Surface Card */
  --card-foreground: #F5F1EB;
  --popover: #2F1D15;           /* Surface Raised */
  --popover-foreground: #F5F1EB;
  --primary: #D28A4C;
  --primary-foreground: #140D0A;
  --secondary: #38220F;         /* Surface Dark */
  --secondary-foreground: #F5F1EB;
  --muted: #2F1D15;
  --muted-foreground: #CFB28C;  /* Text/Secondary */
  --accent: #2F1D15;
  --accent-foreground: #E89B55; /* Text/Accent */
  --destructive: #ED1B2E;
  --border: #3F2319;
  --input: #55321F;             /* Border Soft */
  --ring: #D28A4C;
  --radius: 0.375rem;           /* 6px, botões */

  /* extras fora do contrato shadcn */
  --success: #00A66C;
  --amber: #E3A44E;
  --coral: #F0805F;
  --primary-light: #DD9A5F;
  --primary-dark: #C47B3E;
}
```

No Tailwind v4 os extras entram via `@theme inline { --color-success: var(--success); … }`; no v3, em `theme.extend.colors`.

### Tipografia

Fonte única: **Roboto Mono** (variável `font/family`), pesos 300, 400, 500 e 700. Carregar via `@fontsource/roboto-mono` (ou `next/font`) e definir `--font-sans` e `--font-mono` com ela.

O arquivo tem cerca de 60 text styles (muitos só variam a entrelinha). Proposta de escala consolidada para o Tailwind, mantendo os grupos do Figma:

| Token Tailwind | Tamanho / entrelinha | Peso | Grupo Figma de origem | Uso |
| --- | --- | --- | --- | --- |
| `text-display` | 43 / 70 px | 700 | Display/43 Bold | Título do hero |
| `text-display-sm` | 32 px / auto | 700 | Display/32 Bold | Títulos de página |
| `text-heading` | 28 / 32 px | 700 | Heading 28, 26, 24 | Títulos de seção (ex.: Diário da Cunhagem) |
| `text-title` | 22 / 28 px | 400–700 | Title 23–20 | Nome do NFT na página de detalhes, títulos de card grande |
| `text-body-lg` | 18 / 24 px | 300–700 | Body Large 19–16 | Preços em destaque, botões |
| `text-body` | 15 / 22 px | 400–700 | Body 15–14 | Texto corrido, labels |
| `text-caption` | 13 / 18 px | 400–500 | Caption 13–12 | Metadados, datas, contadores |
| `text-tiny` | 11 / 16 px | 500–700 | Tiny 11–9 | Badges, chips de carteira, copyright |

Amostras medidas: hero 43/70 Bold; botão "EXPLORAR" 16/20 Bold (Body Large/16 Bold).

### Espaçamento, raio e dimensões

- Frame desktop: 1440 px de largura, padding lateral 120 px (conteúdo útil de 1200 px), padding vertical 24 px, **gap de 96 px entre seções**.
- Botão primário: altura 40 px, padding 10/36/10/28 px (com ícone), gap 10 px, raio 6 px.
- Card de produto: 258 × ~356 px, layout vertical, gap 12 px entre imagem e textos.
- Escala base de 4 px (padrão do Tailwind) cobre todos os valores medidos.

---

## Layout, grid e breakpoints

O design define só dois tamanhos: desktop de 1440 px e mobile de 414 px. Tablet não foi desenhado, então o comportamento entre 768 e 1279 px precisa ser decidido (proposta abaixo).

| Breakpoint Tailwind | Faixa | Layout aplicado |
| --- | --- | --- |
| (base) | 0–767 px | Mobile: barra inferior, cards em 2 colunas, telas em tela cheia |
| `md` | 768–1279 px | Proposta: header desktop, grid de 2 colunas, filtros em `Sheet` |
| `xl` | ≥ 1280 px | Desktop conforme Figma |

### Desktop (1440 px)

- Container: `max-w-[1200px] mx-auto` (padding lateral de 120 px no frame de 1440).
- Pilha vertical de seções com `gap-24` (96 px).
- Header ocupa a largura do container, com divisória (`border-b border-border`) abaixo.
- Início: hero em 2 colunas (texto ~600 px + arte quadrada à direita); catálogo com sidebar de filtros (~300 px) + grade de 3 colunas de cards de 258 px com gap ~32 px. Sugestão: `grid-cols-[300px_1fr] gap-12` e grade interna `grid-cols-3 gap-8`.
- Detalhes, Carrinho e Pagamento: 2 colunas (conteúdo principal ~2/3 + coluna lateral de resumo ~1/3).
- Perfil e Carteiras: sidebar de navegação (~230 px) + formulário em 2 colunas.
- Login, Cadastro e Confirmação são **modais** sobre a página, não páginas próprias.

### Mobile (414 px)

- Frame 414 × 896 px com cantos de 40 px (moldura de aparelho; não implementar o raio).
- Padding: 40 px no topo, 24 px nas laterais, gap vertical de 16 px.
- Navegação: barra inferior fixa (Início, Favoritos, botão central flutuante, Carrinho, Perfil) na Home; telas internas usam barra superior com botão voltar + título.
- Grade de NFTs em 2 colunas com deslocamento vertical (efeito *masonry*: a 2ª coluna começa mais abaixo).
- CTAs principais ocupam a largura toda e ficam no rodapé da tela (Comprar NFT, Conectar e finalizar, Confirmar compra).

---

## Inventário de componentes

A interface se resolve com 3 camadas: primitivos do shadcn customizados pelos tokens, cerca de 30 componentes de domínio e 5 componentes de layout. Cada linha abaixo vira uma spec e um arquivo de stories.

### Primitivos shadcn (`components/ui`)

| Componente | Onde aparece | Variantes e estados a cobrir |
| --- | --- | --- |
| `Button` | Explorar, Comprar, Aplicar, Entrar, Salvar, Confirmar compra | `default` (laranja, texto Ink), `outline` (Favoritar, login social), `ghost`, `link` (Esqueceu a senha, Continuar explorando, Adicionar, Remover), `icon`; tamanhos `sm` (32 px), `default` (40 px), `lg` (48 px, mobile); `rounded-full` no mobile; estados hover (Primary Light), active (Primary Dark), disabled, loading |
| `Input` | Todos os formulários | default, focus (borda Primary), preenchido, erro (borda Error + mensagem), disabled; com ícone à direita |
| `Textarea` | Observação do colecionador | default, focus, contador opcional |
| `Label` | Formulários | prop `required` que renderiza o asterisco em Coral |
| `Select` | Rede, Tipo de carteira, sufixo `.eth` | placeholder, aberto, selecionado, disabled |
| `RadioGroup` | Escolha de carteira, "Usar outra carteira?" | não marcado, marcado (anel Primary), disabled |
| `Checkbox` | "Igual à carteira principal" (hoje desenhado como rádio) | marcado / não marcado |
| `Tabs` | Todos os NFTs / Novos lançamentos / Em alta; Detalhes do NFT / Avaliações (19); Entrar / Criar conta | ativo com sublinhado laranja, inativo, hover |
| `ToggleGroup` | Edição: 1/1, 1/10, 1/50, ABERTA | item ativo com contorno Primary, inativo, esgotado (disabled) |
| `Slider` | Faixa de preço (2 polegares) | valores mín./máx., foco por teclado |
| `Pagination` | Grade do catálogo (1 2 3 4 ›) | página ativa preenchida, anterior oculto na pág. 1 |
| `Breadcrumb` | Início / Mercado / Carrinho | último item como página atual |
| `Badge` | RARO, contador do carrinho, chip "METAMASK · WALLETCONNECT · COINBASE" | `default`, `secondary`, `counter` |
| `Dialog` | Login/Cadastro, Confirmação de pedido | com overlay escuro (~60%), botão fechar, foco preso |
| `Carousel` | Hero (3 pontos), Mais desta coleção, Colecionadores também viram | indicadores de página, setas opcionais |
| `Card` | Base de quase todos os blocos | `bg-card`, borda `border` |
| `Table` | Carrinho desktop, resumo da transação | cabeçalho, linhas com fundo Surface Card |
| `DropdownMenu` | Ordenar por, menu ⋮ da carteira (mobile) | — |
| `Sheet` | Filtros no mobile/tablet (botão ao lado da busca) | lado `bottom` no mobile |
| `Avatar` | Avatar do perfil | imagem, fallback com ícone |
| `Separator` | Header, "Ou continue com", rodapé | horizontal, vertical |
| `Skeleton` / `Sonner` | Não desenhados; necessários para carregamento e feedback | — |

### Componentes de domínio (`components/marketplace`)

| Componente | Composição | Props principais | Variantes e estados |
| --- | --- | --- | --- |
| `NftCard` | Moldura Surface Card, arte com cantos arredondados, nome, `PriceTag` | `nft`, `onAddToCart`, `onFavorite`, `onQuickView` | `default` (desktop), `mobile`, `compact` (carrosséis); hover com 3 ações (carrinho, favoritar, ampliar); badge RARO; favoritado |
| `PriceTag` | Valor em ETH (Text/Accent) + preço antigo riscado | `value`, `oldValue?`, `currency`, `size` | normal, promocional |
| `NftGrid` | Grade + `Pagination` | `items`, `columns`, `isLoading` | carregando (skeleton), vazio, `masonry` no mobile |
| `CatalogToolbar` | `Tabs` + "Ordenar por" | `tab`, `sort`, `onChange` | — |
| `FilterSidebar` | `FilterGroup` × 3: Coleções, Faixa de preço, Rede | `filters`, `onChange` | combináveis; item ativo em Text/Accent |
| `FilterGroup` | Título + lista de opções com contagem "(33)" | `title`, `options`, `selected[]` | — |
| `PriceRangeFilter` | `Slider` duplo + texto "Preço: 0,02 – 12,30 ETH" + Aplicar | `min`, `max`, `value` | — |
| `HeroBanner` | Saudação, título display, texto, CTA, arte, indicadores | `slides[]` | `desktop`, `mobile` (card com gradiente e 2 artes) |
| `FeaturedNftBanner` | "NFT EM DESTAQUE / OFERTA LIMITADA" + arte | `nft` | — |
| `PromoCard` | Arte + título + texto + botão Explorar → | `title`, `description`, `image`, `href` | — |
| `BlogCard` | Imagem, data · tempo de leitura, título, resumo, "Ler mais →" | `post` | — |
| `SectionHeader` | Título centralizado + subtítulo | `title`, `subtitle`, `align` | — |
| `NftGallery` | Miniaturas verticais (4) + arte principal + botão lupa | `images[]` | miniatura ativa |
| `NftPurchasePanel` | Nome, `PriceTag`, `RatingStars`, descrição, `EditionSelector`, `QuantityStepper`, Comprar, Favoritar, metadados, compartilhar | `nft`, `onBuy` | sem estoque, já no carrinho |
| `RatingStars` | 5 estrelas Amber + contagem | `value`, `count` | `compact` (pill "★ 4.8 (19)" no mobile) |
| `EditionSelector` | `ToggleGroup` de edições | `editions[]`, `value` | edição esgotada |
| `QuantityStepper` | − valor + | `value`, `min`, `max` | − desabilitado no mínimo; + desabilitado no máximo |
| `NftMetaList` | ID do token, Coleção, Atributos | `items` | — |
| `ShareLinks` | LinkedIn, e-mail, X | `url` | — |
| `NftDetailsTabs` | Abas Detalhes / Avaliações; blocos Rede, Contrato, Direitos autorais | `nft`, `reviews` | — |
| `CartItemRow` | Miniatura, nome, ID do token, preço, `QuantityStepper`, total, lixeira | `item`, `onQty`, `onRemove` | `row` (desktop), `card` (mobile) |
| `OrderSummary` | `PromoCodeInput`, Subtotal, Desconto do lançamento, Taxa de rede ("Taxa estimada"), Total, CTA | `summary`, `ctaLabel`, `onCta` | desktop (lateral), mobile (rodapé) |
| `PromoCodeInput` | Input + botão Aplicar | `onApply` | aplicado, inválido |
| `WalletOption` | Rádio, ícone/inicial, nome, endereço/ENS, rede, menu ⋮ | `wallet`, `selected` | selecionado (borda Primary) |
| `WalletSelector` | Lista de `WalletOption` (Carteira conectada, Carteira e rede) | `wallets[]`, `value` | — |
| `CollectorProfileForm` | Nome de exibição, usuário, rede, endereço, ENS, tipo, indicação, e-mail, observação | `defaultValues`, `onSubmit` | erros por campo |
| `PasswordInput` | `Input` + botão olho | — | oculto / visível |
| `EnsInput` | `Select` (.eth) + `Input` | `value` | — |
| `AuthDialog` | `Tabs` Entrar / Criar conta, formulário, "Ou continue com", `SocialLoginButtons` | `defaultTab`, `open` | erro de credencial, carregando |
| `SocialLoginButtons` | Google e Facebook (outline) | `providers[]` | — |
| `TransactionReceipt` | Ícone, mensagem, faixa ID/Data/Total/Carteira, tabela de itens, taxa, total, nota, "Ver no Etherscan" | `transaction`, `status` | `confirmed` (desenhado), `pending` e `rejected` (a desenhar) |
| `AvatarUploader` | `Avatar` + Alterar + Remover | `src`, `onChange` | sem imagem |
| `WalletForm` | Campos da carteira principal + Salvar carteira | `wallet`, `onSubmit` | — |
| `EmptyState` | Texto auxiliar + ação | `title`, `action` | ex.: "Você ainda não adicionou uma carteira secundária" |
| `NewsletterForm` | Input "digite seu e-mail..." + Enviar | `onSubmit` | sucesso, erro |

### Layout (`components/layout`)

| Componente | Conteúdo | Estados |
| --- | --- | --- |
| `SiteHeader` | Wordmark KURIO; nav Início, Mercado, Criadores, Aprenda (ativo em Primary com sublinhado); busca; carrinho com contador; botão Entrar | deslogado (Entrar), logado (avatar/menu, não desenhado), item ativo por rota |
| `SiteFooter` | 3 destaques (Segurança da carteira, Criadores em destaque, Alertas de lançamentos) + `NewsletterForm`; faixa da marca (KURIO, slogan, e-mail, telefone); 4 colunas de links (Meu perfil, Central de ajuda, Coleções, Redes sociais); ícones sociais; chips de carteiras compatíveis; copyright | — |
| `MobileBottomNav` | Início, Favoritos, botão central flutuante, Carrinho, Perfil | item ativo em Primary |
| `MobileTopBar` | Botão voltar circular + título centralizado; ação à direita opcional (favoritar) | — |
| `AccountSidebar` | "Meu perfil" + Dados do perfil, Carteiras, Atividade, Lista de interesse, Ofertas, Arquivos baixados, Suporte, Sair | item ativo com barra lateral Primary |

---

## Telas

Cada tela abaixo lista as seções de cima para baixo, com o componente responsável entre parênteses. Textos citados são os do Figma e servem como dados de mock.

### 1. Início — desktop

1. **Header** (`SiteHeader`): "Início" ativo; carrinho com contador.
2. **Hero** (`HeroBanner`): "Bem-vindo à Kurio"; título "SEJA DONO DO FUTURO DA ARTE DIGITAL" (Display 43/70); texto "Descubra NFTs selecionados de criadores emergentes e consagrados…"; botão EXPLORAR; arte à direita; 3 pontos de paginação (carrossel).
3. **Catálogo**: à esquerda `FilterSidebar` com Coleções (Arte digital 33, Fotografia 12, Música 65, Arte 3D 39, Colecionáveis 23, Generativa 17, Jogos 19, Assinaturas 13, Utilidade 18), Faixa de preço (0,02 – 12,30 ETH, botão Aplicar) e Rede (Ethereum 119, Polygon 78, Solana 86); abaixo, `FeaturedNftBanner`. À direita `CatalogToolbar` (abas + "Ordenar por: Listados recentemente") e `NftGrid` 3 × 3 com `Pagination`.
4. **Promos**: 2 `PromoCard` lado a lado ("Lançamentos gênesis de edição limitada", "Arte digital selecionada e muito mais").
5. **Blog** "Diário da Cunhagem" (`SectionHeader` + 4 `BlogCard`): Como funciona a propriedade de NFTs; 10 artistas digitais para acompanhar; Raridade, atributos e procedência; Como proteger sua carteira.
6. **Footer** (`SiteFooter`).

### 2. Início — mobile

1. Busca "Explorar coleções" + botão de filtros (abre `Sheet` com `FilterSidebar`).
2. `HeroBanner` variante mobile: "SEJA DONO DA CULTURA DIGITAL", link "EXPLORAR →", 2 artes sobrepostas, 3 pontos.
3. Abas do catálogo (rolagem horizontal).
4. `NftGrid` em 2 colunas com deslocamento; card com coração no canto e badge RARO.
5. `MobileBottomNav` fixo.

### 3. Detalhes do NFT — desktop

1. Header ("Mercado" ativo) e `Breadcrumb` Início / Mercado.
2. Duas colunas: `NftGallery` (4 miniaturas + arte com lupa) e `NftPurchasePanel` — "Emerald Ape #042", 1.19 ETH, 5 estrelas "19 avaliações de colecionadores", "Sobre este NFT", Edição (1/1, 1/10, 1/50 ativo, ABERTA), stepper, COMPRAR + Favoritar, ID do token, Coleção Kurio Apes, Atributos, "Compartilhar este NFT".
3. `NftDetailsTabs`: "Detalhes do NFT" e "Avaliações de colecionadores (19)"; blocos Rede, Contrato, Direitos autorais ("0x7A42…19E8 – Contrato inteligente ERC-721 verificado").
4. "Mais desta coleção": `Carousel` de 5 `NftCard` compactos com indicadores.
5. Footer.

### 4. Detalhes do NFT — mobile

`MobileTopBar` com voltar e favoritar sobre a arte em tela cheia; painel inferior arredondado com nome, pill "★ 4.8 (19)", descrição, Edição, metadados; barra fixa com "Qtd." (stepper), preço, botão "Comprar NFT" e botão circular de carrinho.

### 5. Carrinho de NFTs — desktop

1. Breadcrumb Início / Mercado / Carrinho.
2. Tabela (colunas NFTs, Preço, Edições, Total) com `CartItemRow` × 3 e lixeira por linha.
3. Coluna "Resumo da carteira" (`OrderSummary`): Código promocional + Aplicar; Subtotal 26.83 ETH; Desconto do lançamento (−) 00.00; Taxa de rede 0.016 ETH ("Taxa estimada"); Total 26.846 ETH; "Conectar e finalizar"; link "Continuar explorando".
4. "Colecionadores também viram": carrossel de 5 cards.
5. Footer.

### 6. Carrinho — mobile

Título "Carrinho de NFTs" com voltar; lista de `CartItemRow` variante card (arte, nome, "Edição: 1/50", preço, stepper); `OrderSummary` fixo no rodapé com código promocional em formato pill e "Conectar e finalizar".

### 7. Pagamento — desktop

1. Breadcrumb Início / Mercado / Pagamento.
2. Coluna esquerda "Perfil do colecionador" (`CollectorProfileForm`, 2 colunas): Nome de exibição\*, Nome de usuário\*, Rede\* (select), Nome do perfil\*, Endereço da carteira\* (placeholder "Endereço 0x da carteira") + "ENS ou carteira secundária (opcional)", Tipo de carteira\* (select), Código de indicação\*, E-mail\*, Nome ENS\* (`EnsInput`), rádio "Usar outra carteira?", Observação do colecionador (opcional).
3. Coluna direita "Seus NFTs": itens com quantidade "(x 2)" e subtotal; "Tem um código promocional? Aplique aqui"; totais; "Carteira e rede" (`WalletSelector`: MetaMask, Coinbase Wallet selecionada); "Confirmar compra".
4. Footer.

### 8. Pagamento — mobile

Título "Pagamento com carteira"; "Carteira conectada" com link "Trocar carteira" e 2 `WalletOption` (Reserva — nova.kurio.eth, Rede Polygon; Principal — 0xA91F…E82C, Rede principal Ethereum) com menu ⋮; "Carteira e rede" (WalletConnect, MetaMask, Coinbase Wallet); Total 8.936 ETH; "Confirmar compra" fixo. O formulário de perfil não aparece no mobile.

### 9. Confirmação de pedido — desktop (modal)

`Dialog` centralizado (~400 px) com `TransactionReceipt`: ícone de envelope "THANK YOU"; "Seus NFTs agora estão na sua carteira"; faixa com ID da transação 0xA91F…E82C, Data 29 Jul, 2026, Total 26.846 ETH, Carteira MetaMask; "Detalhes da transação" (NFTs, Edições, Subtotal); Taxa de rede e Total; nota "Transação confirmada na Ethereum…"; botão "Ver no Etherscan"; barra laranja na base.

### 10. Login e Cadastro — desktop (modal)

`AuthDialog` ancorado sob o botão Entrar, sobre a Home. Abas "Entrar | Criar conta".

- **Entrar**: "Entre para gerenciar sua carteira, coleção e perfil de criador."; e-mail; senha com olho; "Esqueceu a senha?"; Entrar; "Ou continue com"; Google; Facebook.
- **Criar conta**: "Crie seu perfil de colecionador e conecte uma carteira quando quiser."; Nome de usuário; e-mail; Senha; Confirmar senha; Criar conta; login social.

A Home ao fundo mostra o estado *hover* do `NftCard` (ações carrinho, favoritar, ampliar) e o badge RARO.

### 11. Login e Cadastro — mobile (tela cheia)

Wordmark KURIO grande centralizado; título "Entrar" ou "Criar perfil de colecionador"; mesmos campos do desktop; botão principal largo; login social; links "Novo na Kurio? Crie uma conta" e "Já tem uma conta? Entre".

### 12. Perfil do colecionador — desktop

`AccountSidebar` ("Dados do perfil" ativo) + formulário "Perfil do colecionador": Nome de exibição\*, Nome de usuário\*, E-mail\*, Nome ENS\*, Apelido da carteira\*, Avatar (`AvatarUploader`: Alterar, Remover); seção "Alterar senha" (Senha atual, Nova senha, Confirmar nova senha, todos `PasswordInput`); botão Salvar. Sem footer.

### 13. Carteiras — desktop

`AccountSidebar` ("Carteiras" ativo). "Carteira principal" + "Estas carteiras ficam disponíveis no pagamento e para receber NFTs comprados." + link Adicionar; `WalletForm` com os mesmos campos do pagamento; "Salvar carteira". "Carteira secundária" com opção "Igual à carteira principal", Adicionar e `EmptyState` "Você ainda não adicionou uma carteira secundária."

---

## Fluxos, estados e acessibilidade

O fluxo principal é a compra em 4 telas; login e carteiras alimentam esse fluxo, e só o desfecho "confirmado" foi desenhado.

```mermaid
flowchart LR
  auth["Login / Cadastro (modal)"] -- botão Entrar --> home
  account["Perfil · Carteiras"] -- carteiras salvas --> pay
  home["Início"] -- Comprar --> detail["Detalhes do NFT"]
  detail -- Adicionar ao carrinho --> cart["Carrinho"]
  cart -- Conectar e finalizar --> pay["Pagamento"]
  pay -- Confirmar compra --> tx{"Transação"}
  tx --> ok["Confirmada (modal desenhado)"]
  tx -.-> pending["Pendente (a desenhar)"]
  tx -.-> rejected["Recusada (a desenhar)"]
```

Login/Cadastro abre a partir do botão Entrar do header em qualquer tela; as carteiras cadastradas em Perfil · Carteiras aparecem como opções no Pagamento.

### Estados de interface a especificar (não desenhados)

- **Carregamento**: `Skeleton` para `NftCard`, `NftPurchasePanel`, `OrderSummary` e listas de filtros.
- **Vazio**: carrinho vazio, busca/filtro sem resultados, lista de interesse vazia.
- **Erro**: falha ao carregar catálogo, código promocional inválido, erro de validação por campo, carteira recusou a assinatura.
- **Transação**: `pending` (spinner + hash) e `rejected` (motivo + tentar novamente) reaproveitando o layout de `TransactionReceipt`.
- **Sessão**: header logado (avatar ou menu no lugar de Entrar), rotas de conta protegidas.
- **Feedback**: toast ao adicionar ao carrinho, favoritar, salvar perfil/carteira.
- **Limites**: botão − do stepper desabilitado na quantidade mínima (1); + desabilitado no estoque máximo da edição.

### Regras de comportamento

- Filtros da sidebar são combináveis (coleção + faixa de preço + rede) e devem refletir na URL (`?colecao=arte-digital&rede=ethereum&min=0.02&max=12.3`).
- Abas do catálogo e ordenação também vão para a URL.
- Totais: Total = Subtotal − Desconto + Taxa de rede; valores em ETH com até 3 casas.
- Endereços longos exibidos truncados no meio (`0xA91F…E82C`) com opção de copiar.

### Acessibilidade

- Contraste: Foreground `#F5F1EB` sobre Ink `#140D0A` passa AA com folga; validar Text/Secondary `#CFB28C` e Text/Accent `#E89B55` em textos de 12–13 px sobre Surface Card.
- Botões só com ícone (busca, carrinho, favoritar, lixeira, voltar, lupa) precisam de `aria-label`; contador do carrinho anunciado ("Carrinho, 6 itens").
- `Dialog` com foco preso, `Esc` fecha e o foco volta ao botão que abriu.
- `Slider` de preço acompanhado de inputs numéricos (precisão no mobile).
- Campos obrigatórios com `aria-required` e mensagem de erro ligada por `aria-describedby`.
- Estados de foco visíveis (`ring` Primary) em todos os interativos.

---

## Estrutura do Storybook

A árvore do Storybook espelha as camadas do inventário: Foundations → UI → Marketplace → Layout → Pages. Assim cada spec aponta para uma story e o time revisa componentes isolados antes das telas.

### Hierarquia

```text
Foundations/
  Colors            (todas as cores da tabela de tokens, com hex e nome)
  Typography        (escala consolidada em Roboto Mono)
  Spacing & Radius
  Icons
UI/                 (primitivos shadcn customizados)
  Button, Input, Textarea, Label, Select, RadioGroup, Checkbox,
  Tabs, ToggleGroup, Slider, Pagination, Breadcrumb, Badge,
  Dialog, Sheet, Carousel, Card, Table, DropdownMenu, Avatar, Skeleton
Marketplace/
  Catalog/   NftCard, PriceTag, NftGrid, CatalogToolbar,
             FilterSidebar, FilterGroup, PriceRangeFilter
  Home/      HeroBanner, FeaturedNftBanner, PromoCard, BlogCard, SectionHeader
  Product/   NftGallery, NftPurchasePanel, RatingStars, EditionSelector,
             QuantityStepper, NftMetaList, ShareLinks, NftDetailsTabs
  Checkout/  CartItemRow, OrderSummary, PromoCodeInput, WalletOption,
             WalletSelector, CollectorProfileForm, TransactionReceipt
  Auth/      AuthDialog, PasswordInput, SocialLoginButtons
  Account/   AvatarUploader, WalletForm, EnsInput, EmptyState
Layout/
  SiteHeader, SiteFooter, MobileBottomNav, MobileTopBar, AccountSidebar
Pages/
  Home, NftDetail, Cart, Checkout, OrderConfirmation,
  Login, SignUp, Profile, Wallets   (cada uma com Desktop e Mobile)
```

### Stories mínimas por componente

| Componente | Stories |
| --- | --- |
| `Button` | Default, Outline, Ghost, Link, Icon, Small, Large, Pill (mobile), Disabled, Loading, WithIcon |
| `Input` / `PasswordInput` | Empty, Filled, Focus, Error, Disabled, WithIcon, PasswordVisible |
| `NftCard` | Default, OnSale (preço riscado), Rare (badge), Hover (ações visíveis via `play`), Favorited, Mobile, Compact, Loading |
| `NftGrid` | Desktop3Cols, MobileMasonry, Loading, Empty |
| `FilterSidebar` | Default, WithSelection, Combined (coleção + preço + rede) |
| `QuantityStepper` | Default, AtMin (− desabilitado), AtMax |
| `EditionSelector` | Default, SoldOutEdition |
| `OrderSummary` | Desktop, Mobile, WithPromoApplied, InvalidPromo |
| `WalletSelector` | Desktop, MobileConnected (com menu ⋮), NoneSelected |
| `AuthDialog` | SignIn, SignUp, Error, Submitting |
| `TransactionReceipt` | Confirmed, Pending, Rejected |
| `SiteHeader` | LoggedOut, LoggedIn, CartWithItems, ActiveMercado |
| Páginas | Desktop (viewport 1440) e Mobile (viewport 414) |

### Configuração recomendada

- **Addons**: `@storybook/addon-essentials`, `@storybook/addon-a11y`, `@storybook/addon-interactions` (hover, abrir modal, mudar quantidade), `@storybook/addon-themes` (aplica a classe `dark` fixa).
- **Viewports customizados**: `mobile414` (414 × 896) e `desktop1440` (1440 × 900).
- **Decorator global**: importa `globals.css`, aplica `bg-background text-foreground font-mono` e envolve em `MemoryRouter`/providers.
- **Mocks** em `src/mocks/`: `nfts.ts` (Emerald Ape #042, Sage Nomad #009, Neon Vessel #552, Cosmic Bloom #118, Violet Nomad #314, Ivory Baron #088, Golden Beat #207, Golden Signal #160), `collections.ts` (com contagens), `cart.ts`, `wallets.ts` (Reserva nova.kurio.eth/Polygon, Principal 0xA91F…E82C/Ethereum), `posts.ts`, `transaction.ts`. Usar MSW para simular API em stories de página.
- **Docs**: cada componente com `tags: ['autodocs']` e `argTypes` das variantes, para a spec referenciar a tabela de props gerada.

### Exemplo de story

```tsx
import type { Meta, StoryObj } from '@storybook/react';
import { NftCard } from './nft-card';
import { nfts } from '@/mocks/nfts';

const meta = {
  title: 'Marketplace/Catalog/NftCard',
  component: NftCard,
  tags: ['autodocs'],
  args: { nft: nfts.emeraldApe },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'mobile', 'compact'] },
  },
} satisfies Meta<typeof NftCard>;
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const OnSale: Story = { args: { nft: nfts.neonVessel } }; // 1.99 ETH, antes 2.29 ETH
export const Rare: Story = { args: { nft: { ...nfts.neonVessel, badge: 'RARO' } } };
export const Mobile: Story = {
  args: { variant: 'mobile' },
  globals: { viewport: { value: 'mobile414' } },
};
```

---

## Pontos em aberto e inconsistências

O arquivo tem 66 comentários e várias divergências entre telas; as decisões abaixo precisam ser fechadas antes das specs. A coluna "Proposta" é a sugestão padrão caso ninguém decida diferente. Os números entre parênteses (#) são os comentários do Figma.

| Ponto | Onde | Proposta |
| --- | --- | --- |
| Marca: arquivo "GreenMint", telas "Kurio" | Todas | Usar Kurio nas telas; nome do repositório a definir |
| Raio de botões diverge: 6 px no desktop, pill e gradiente no mobile, ~10 px no login mobile | Botões | Um `Button` com prop `shape` (`default` / `pill`); remover gradiente ou virar variante explícita |
| Steppers diferentes no desktop e no mobile (#15) | Carrinho | Um único `QuantityStepper` |
| Mesmo NFT com IDs diferentes: Violet Nomad #0009 vs #0314; Ivory Baron #0552 vs #0088 (#21) | Carrinho × Pagamento | Dados vêm do mock único; ignorar o texto do Figma |
| Subtotal mobile não fecha (itens somam 8.14 ETH; tela mostra 8.92) | Carrinho mobile | Totais sempre calculados, nunca fixos |
| Arte não corresponde ao nome em alguns cards | Login/Cadastro (Home de fundo) | Mock único por NFT |
| Edições divergem: desktop 1/1, 1/10, 1/50, ABERTA; mobile 1/10, 1/10, 1/50, ABERTA | Detalhes | Usar a lista do desktop |
| Miniaturas da galeria: edições ou variações? (#23) | Detalhes desktop | Tratar como imagens do mesmo NFT, sem mudar dados |
| Formulário "Perfil do colecionador" (10 campos) só existe no pagamento desktop (#20) | Pagamento | Pedir só carteira no checkout; perfil fica em Conta |
| Opção de carteira com o chip "METAMASK · WALLETCONNECT · COINBASE" parece um placeholder (#70) | Pagamento desktop | Substituir por WalletConnect, como no mobile |
| Estados "pendente" e "recusado" da transação não desenhados (#19) | Confirmação | Variantes do mesmo `TransactionReceipt` |
| Sem versão mobile de Confirmação, Perfil e Carteiras (#3) | Mobile | Adaptar o layout desktop em 1 coluna |
| Header de telas logadas ainda mostra "Entrar" e "Início" ativo (#14) | Perfil, Carteiras | Header logado com avatar; nenhum item de nav ativo |
| Modal sem overlay escurecido (#58) | Login/Cadastro | Overlay preto ~60% do `Dialog` |
| "Igual à carteira principal" desenhado como rádio | Carteiras | `Checkbox` |
| Nome ENS com select de sufixo só tem ".eth" (#18) | Pagamento, Perfil | Input com sufixo fixo ".eth" |
| Ícones W, C, D são letras sem significado (#17) | Footer | Trocar por ícones (escudo, estrela, sino) |
| Coleções fora de ordem alfabética (#12); filtros devem ser combináveis (#4) | Sidebar | Ordenar A–Z; múltipla seleção |
| Opções de "Ordenar por" não definidas (#6) | Catálogo | Listados recentemente, Menor preço, Maior preço, Mais populares |
| Função do botão central da barra mobile não definida (#8) | Mobile | Confirmar com design (scan de QR?) |
| Botão de excluir sem espaço no card mobile (#16) | Carrinho mobile | Remover ao chegar a 0 ou com gesto de arrastar |
| Alinhamentos, paddings e margens irregulares (cerca de 40 comentários: #24–#61) | Várias | Seguir os tokens de espaçamento, não o pixel do Figma |
| Paleta só tem tema escuro (#9) | Global | Implementar só dark; estrutura de variáveis já permite um light depois |
