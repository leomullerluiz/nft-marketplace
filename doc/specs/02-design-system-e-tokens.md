# SPEC-02 — Design system e tokens

> Depende de: 01 · Desbloqueia: 03, 07 e todas as telas

## Objetivo

Aplicar a identidade Kurio (tema escuro, Roboto Mono, acento cobre) aos primitivos shadcn existentes, criar as escalas tipográficas e de layout do Figma e os estados que o Figma não desenhou (skeleton com shimmer, foco, erro, disabled), preservando contraste AA.

## Tokens de cor

Mantém o padrão atual do projeto (`hsl(var(--token))` no `tailwind.config.ts`). Substituir os blocos `:root` e `.dark` de `src/index.css` por um único `:root`:

```css
:root {
  --background: 18 33.3% 5.9%;          /* #140D0A Ink */
  --foreground: 36 33.3% 94.1%;         /* #F5F1EB */
  --card: 13.3 33.3% 10.6%;             /* #241612 Surface Card */
  --card-foreground: 36 33.3% 94.1%;
  --popover: 18.5 38.2% 13.3%;          /* #2F1D15 Surface Raised */
  --popover-foreground: 36 33.3% 94.1%;
  --primary: 27.8 59.8% 56.1%;          /* #D28A4C */
  --primary-foreground: 18 33.3% 5.9%;  /* #140D0A (contraste 6.85:1) */
  --primary-light: 28.1 64.9% 62%;      /* #DD9A5F hover */
  --primary-dark: 27.3 53.2% 50.6%;     /* #C47B3E pressed */
  --secondary: 27.8 57.7% 13.9%;        /* #38220F Surface Dark */
  --secondary-foreground: 36 33.3% 94.1%;
  --muted: 18.5 38.2% 13.3%;            /* #2F1D15 */
  --muted-foreground: 34 41.1% 68%;     /* #CFB28C Text/Secondary */
  --accent: 18.5 38.2% 13.3%;
  --accent-foreground: 28.6 76.2% 62.2%;/* #E89B55 Text/Accent */
  --destructive: 354.6 85.4% 51.8%;     /* #ED1B2E Error (bordas, ícones) */
  --destructive-text: 354.5 100% 68%;     /* #FF5C6B ajuste a11y para texto */
  --destructive-foreground: 0 0% 100%;
  --border: 15.8 43.2% 17.3%;           /* #3F2319 divisórias */
  --input: 21.1 46.6% 22.7%;            /* #55321F Border Soft (decorativo) */
  --input-strong: 23.1 39.4% 38.8%;     /* #8A5A3C ajuste a11y para borda de campo */
  --ring: 27.8 59.8% 56.1%;
  --success: 159 100% 32.5%;            /* #00A66C */
  --amber: 34.6 72.7% 59.8%;            /* #E3A44E estrelas */
  --coral: 13.7 82.9% 65.7%;            /* #F0805F obrigatório, promo, alerta */
  --surface-elevated: 0 0% 98.4%;       /* #FBFBFB fundo da arte */
  --text-strong: 38.2 40.7% 94.7%;      /* #F7F3EC */
  --ink-secondary: 36.8 34.5% 54.5%;    /* #B39463 */
  --radius: 0.375rem;                   /* 6px */
}
```

Adicionar no `tailwind.config.ts`: `primary.light`, `primary.dark`, `destructive.text`, `input.strong`, `success`, `amber`, `coral`, `surface-elevated`, `text-strong`, `ink-secondary`. Remover os tokens `sidebar-*` e `darkMode`.

### Desvios de acessibilidade (documentar no ARCHITECTURE.md)

| Token Figma | Problema medido | Ajuste |
| --- | --- | --- |
| Error `#ED1B2E` | 4.39:1 sobre Ink e 4.00:1 sobre Surface Card (texto pequeno exige 4.5:1) | Mensagens de erro usam `#FF5C6B` (6.41:1 / 5.84:1); a borda continua `#ED1B2E` |
| Border Soft `#55321F` em inputs | 1.71:1 sobre Ink (componente de UI exige 3:1) | Borda de campo `#8A5A3C` (3.31:1); `#55321F` fica para divisórias decorativas |

Os demais pares usados em texto passam AA: `#CFB28C`/Card 8.68:1, `#E89B55`/Card 7.72:1, `#F0805F`/Card 6.64:1, `#00A66C`/Card 5.57:1.

## Tipografia

- Instalar `@fontsource/roboto-mono` com pesos 300/400/500/700, subset `latin`, `font-display: swap`. Importar em `src/styles/fonts.ts`.
- Pré-carregar o woff2 de 400 e 700 no `index.html` (`<link rel="preload" as="font" crossorigin>`), pois o título do hero é o LCP.
- `fontFamily.sans` e `fontFamily.mono` = `['"Roboto Mono"', 'ui-monospace', 'monospace']`.

Escala no `tailwind.config.ts` (`theme.extend.fontSize`):

| Classe | Tamanho / entrelinha | Peso padrão |
| --- | --- | --- |
| `text-display` | 43px / 70px | 700 |
| `text-display-sm` | 32px / 40px | 700 |
| `text-heading` | 28px / 32px | 700 |
| `text-title` | 22px / 28px | 500 |
| `text-body-lg` | 18px / 24px | 500 |
| `text-body` | 15px / 22px | 400 |
| `text-caption` | 13px / 18px | 400 |
| `text-tiny` | 11px / 16px | 500 |

No mobile o `text-display` cai para 28/36 (classe responsiva no `HeroBanner`, não no token).

## Layout

- `container`: `max-width: 1200px`, padding lateral 24px (base), 32px (`md`), 0 dentro de 1440 (o max-width já gera os 120px).
- Breakpoints: manter `md` (768) e `xl` (1280) do Tailwind; não criar breakpoints novos.
- Gap entre seções: `gap-24` no desktop, `gap-12` no tablet, `gap-8` no mobile.
- Alvos de toque ≥ 44 × 44px no mobile.

## Primitivos shadcn a customizar (`src/components/ui`)

| Componente | Ajustes |
| --- | --- |
| `Button` | variants `default` (Primary, texto Ink, hover `primary-light`, active `primary-dark`), `outline` (borda `input-strong`), `ghost`, `link` (Text/Accent), `destructive`; sizes `sm` 32px, `default` 40px, `lg` 48px, `icon`; prop `shape: 'default' \| 'pill'`; prop `loading` (spinner + `aria-busy`, mantém largura); texto em caixa alta onde o Figma usa (EXPLORAR, COMPRAR) |
| `Input` | fundo Card, borda `input-strong`, foco borda Primary + ring, estado `aria-invalid` com borda Error; slot de ícone à direita |
| `Label` | prop `required` renderiza `*` em Coral com `aria-hidden` (o campo recebe `aria-required`) |
| `FormMessage` | cor `destructive-text`, ícone de alerta (estado não só por cor), `id` ligado por `aria-describedby` (o `form.tsx` do shadcn já faz; validar) |
| `Tabs` | aba ativa com sublinhado Primary 2px e peso 700; inativa `muted-foreground` |
| `ToggleGroup` | item ativo com contorno Primary; item `disabled` com risco no texto + sufixo "Esgotada" |
| `Select`, `RadioGroup`, `Checkbox`, `Slider`, `Pagination`, `Breadcrumb`, `Badge`, `Dialog`, `Sheet`, `Carousel`, `Card`, `Table`, `DropdownMenu`, `Avatar`, `Separator`, `Textarea` | cores/raios pelos tokens; `Dialog` com overlay preto 60% e botão fechar com `aria-label="Fechar"`; `Pagination` ativo preenchido Primary; `Badge` variants `default`, `secondary`, `counter`, `rare` |
| `Skeleton` | ver abaixo |
| `Sonner` | tema escuro com tokens; `richColors` desligado; ícones por tipo |

Criar também `VisuallyHidden`, `LiveRegion` (região `aria-live` global usada por SPEC-19) e `Spinner`.

## Skeleton com shimmer

```css
@layer components {
  .skeleton {
    @apply relative overflow-hidden rounded-md bg-muted;
  }
  .skeleton::after {
    content: '';
    position: absolute; inset: 0;
    transform: translateX(-100%);
    background: linear-gradient(90deg, transparent, hsl(var(--popover-foreground) / 0.06), transparent);
    animation: shimmer 1.4s infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    .skeleton::after { animation: none; }
  }
}
```

- `Skeleton` aceita `className` para reproduzir as dimensões exatas do conteúdo (evita CLS).
- Containers em carregamento recebem `aria-busy="true"` e um texto `sr-only` "Carregando…".
- Regra global: `@media (prefers-reduced-motion: reduce)` desliga transições de carrossel, hover-scale e animações do `tailwindcss-animate`.

## Ícones

`lucide-react` com mapeamento do Iconly Curved: busca `Search`, carrinho `ShoppingBag`, favoritar `Heart`, lupa `ZoomIn`, lixeira `Trash2`, voltar `ArrowLeft`, menu `MoreVertical`, olho `Eye`/`EyeOff`, filtro `SlidersHorizontal`. Os ícones "W, C, D" do footer viram `ShieldCheck`, `Star`, `Bell` (comentário #17 do Figma). Logos de carteira e login social em SVG próprios em `src/assets/brands/`.

## Assets

Exportar do Figma (arte dos NFTs, hero, promos, blog, avatar padrão) para `public/assets/` em WebP, nas larguras 320/640/1024 para `srcset`. Registrar no ARCHITECTURE.md qualquer asset substituído.

## Testes

- Storybook (SPEC-03): stories de Foundations (cores com contraste, tipografia, espaçamento) e de cada primitivo com todos os estados.
- Sem E2E específico nesta spec; a regressão visual das telas (SPEC-20) cobre os tokens.

### Testes unitários

- `src/styles/tokens.test.ts`: lê os pares de contraste usados em texto (tabela acima) a partir de um mapa `tokens.ts` exportado e falha se algum ficar abaixo de 4.5:1 (texto) ou 3:1 (borda de campo, foco). Isso trava regressões ao mexer em cor.
- `button.test.tsx`: `loading` desabilita, mantém o texto acessível e expõe `aria-busy`; `asChild` preserva o elemento filho.
- `label.test.tsx`: `required` renderiza `*` com `aria-hidden` e não altera o nome acessível do campo.
- `toggle-group.test.tsx`: item esgotado é `disabled`, tem o texto "Esgotada" (não só cor) e é pulado pela navegação por setas.
- `skeleton.test.tsx`: aplica as dimensões recebidas e o container ganha `aria-busy`.
- `axe` sem violações nos primitivos com label (`Input` + `Label` + `FormMessage`).

## Notas de implementação (28/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Fonte de verdade | `src/styles/tokens.ts` (hex, nome no Figma, uso) + pares de contraste | `tokens.test.ts` garante que `index.css` e `tailwind.config.ts` batem com ela e que os 27 pares passam AA; também alimenta as stories de Foundations (SPEC-03) |
| Novo token `destructive-strong` `#D21F30` | Fundo do botão destrutivo | Branco sobre `#ED1B2E` dá 4.38:1 (reprova). Terceiro desvio de a11y; entra na tabela de desvios do ARCHITECTURE.md |
| `tailwind-merge` estendido | `cn` conhece `text-display`, `text-body` etc. como tamanho de fonte | Sem isso, `cn('text-body', 'text-primary')` descartava uma classe |
| Cores com `<alpha-value>` | `hsl(var(--x) / <alpha-value>)` | Permite `bg-primary/40`, `bg-destructive-strong/90` |
| Escala tipográfica em `rem` | 43/70 → `2.6875rem/4.375rem` etc. | Respeita zoom de texto (§8) |
| Container | Classe `.container` em `index.css` (plugin do Tailwind desligado) | 1200px úteis com padding 24/32/0 via `--container-pad` |
| Preload de fontes | Plugin `preloadFonts` no `vite.config.ts` | Os woff2 têm hash no build; injeta preload só de 400 e 700 |
| `Skeleton` + `SkeletonGroup` | `Skeleton` é `aria-hidden`; `SkeletonGroup` dá `aria-busy` + "Carregando…" | Separar o bloco visual do anúncio |
| `Tabs` | Lista rola na horizontal (`max-w-full overflow-x-auto`), sublinhado e anel de foco internos | Abas estouravam 390px; o anel externo seria cortado pela rolagem |
| `ToggleGroupItem` | Prop `soldOut` (desabilita, risca, mostra "Esgotada") | Regra do item esgotado fica no primitivo, não em cada tela |
| `Input` | Prop `endAdornment` | Slot à direita (mostrar senha, colar endereço) |
| `LiveRegion` + `lib/announce.ts` | Montado nos providers; `announce(msg, 'polite' \| 'assertive')` | Facades anunciam sem importar componentes |
| Rótulos | Pagination, Breadcrumb, Carousel e botões "Fechar" em pt-BR | Eram "Previous", "Close" etc. |
| Pendente | SVGs de marcas (`src/assets/brands/`) e assets do Figma | Logos entram com as telas que os usam (SPEC-09/15); exportar do Figma exige autorizar o conector |

## Critérios de aceite

- [ ] Nenhuma cor hex solta em componentes; só tokens.
- [ ] Roboto Mono carregada localmente, sem requisição a Google Fonts.
- [ ] `Button`, `Input`, `Tabs`, `ToggleGroup`, `Skeleton` com todos os estados da tabela.
- [ ] Shimmer desliga com `prefers-reduced-motion: reduce`.
- [ ] Pares de contraste da tabela de desvios aplicados.
