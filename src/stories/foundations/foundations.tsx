/**
 * Blocos das páginas de Foundations (Storybook). Leem as mesmas fontes de
 * verdade do app (tokens.ts, typography.ts), então a documentação não diverge.
 * As amostras usam as variáveis CSS reais: se o CSS mudar, a amostra muda.
 */
import {
  ArrowLeft,
  Bell,
  Eye,
  EyeOff,
  Heart,
  MoreVertical,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Trash2,
  ZoomIn,
  type LucideIcon,
} from 'lucide-react';
import { colorTokens, contrastPairs, contrastRatio, type ColorToken } from '@/styles/tokens';
import {
  fontSizeDocs,
  fontSizeNames,
  fontSizeScale,
  remToPx,
  type FontSize,
} from '@/styles/typography';

const cssColor = (token: ColorToken) => `hsl(var(--${token}))`;

export function ColorPalette() {
  const names = Object.keys(colorTokens) as ColorToken[];
  return (
    <div className="not-prose grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
      {names.map((name) => {
        const token = colorTokens[name];
        return (
          <figure key={name} className="m-0 overflow-hidden rounded-lg border bg-card">
            <div className="h-16 border-b" style={{ background: cssColor(name) }} />
            <figcaption className="flex flex-col gap-0.5 p-3 text-caption">
              <code className="font-bold text-foreground">--{name}</code>
              <span className="text-accent-foreground">{token.hex}</span>
              <span className="text-muted-foreground">{token.figma}</span>
              <span className="text-muted-foreground">{token.use}</span>
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}

export function ContrastTable() {
  return (
    <table className="not-prose w-full border-collapse text-body">
      <caption className="sr-only">Pares de contraste medidos (WCAG 2.x)</caption>
      <thead>
        <tr className="border-b text-left text-muted-foreground">
          <th className="p-2">Amostra</th>
          <th className="p-2">Texto / borda</th>
          <th className="p-2">Fundo</th>
          <th className="p-2">Razão</th>
          <th className="p-2">Mínimo</th>
          <th className="p-2">Uso</th>
        </tr>
      </thead>
      <tbody>
        {contrastPairs.map((pair) => {
          const ratio = contrastRatio(colorTokens[pair.fg].hex, colorTokens[pair.bg].hex);
          const ok = ratio >= pair.min;
          return (
            <tr key={`${pair.fg}-${pair.bg}`} className="border-b">
              <td className="p-2">
                <span
                  className="inline-block rounded-sm px-2 py-1 font-bold"
                  style={{
                    color: cssColor(pair.fg),
                    background: cssColor(pair.bg),
                    border: pair.min === 3 ? `2px solid ${cssColor(pair.fg)}` : undefined,
                  }}
                >
                  Kurio
                </span>
              </td>
              <td className="p-2">
                <code>{pair.fg}</code>
              </td>
              <td className="p-2">
                <code>{pair.bg}</code>
              </td>
              <td className="p-2 tabular-nums">
                {ratio.toFixed(2)}:1 {ok ? '✓' : '✗'}
              </td>
              <td className="p-2 tabular-nums">{pair.min}:1</td>
              <td className="p-2 text-muted-foreground">{pair.use}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Classes literais: o Tailwind só gera classes que aparecem inteiras no código. */
const fontSizeClass: Record<FontSize, string> = {
  display: 'text-display',
  'display-sm': 'text-display-sm',
  heading: 'text-heading',
  title: 'text-title',
  'body-lg': 'text-body-lg',
  body: 'text-body',
  caption: 'text-caption',
  tiny: 'text-tiny',
};

export function TypeScale() {
  return (
    <div className="not-prose flex flex-col divide-y">
      {fontSizeNames.map((name) => {
        const [size, { lineHeight, fontWeight }] = fontSizeScale[name];
        return (
          <div key={name} className="grid gap-2 py-4 md:grid-cols-[220px_1fr] md:items-baseline">
            <div className="flex flex-col text-caption text-muted-foreground">
              <code className="text-foreground">{fontSizeClass[name]}</code>
              <span>
                {remToPx(size)}/{remToPx(lineHeight)}px · peso {fontWeight}
              </span>
              <span>{fontSizeDocs[name].figma}</span>
            </div>
            <p className={`${fontSizeClass[name]} m-0 truncate`}>{fontSizeDocs[name].use}</p>
          </div>
        );
      })}
    </div>
  );
}

const spacing = [
  ['1', 4, 'w-1'],
  ['2', 8, 'w-2'],
  ['3', 12, 'w-3'],
  ['4', 16, 'w-4'],
  ['6', 24, 'w-6'],
  ['8', 32, 'w-8'],
  ['10', 40, 'w-10'],
  ['12', 48, 'w-12'],
  ['16', 64, 'w-16'],
  ['24', 96, 'w-24'],
] as const;

export function SpacingScale() {
  return (
    <div className="not-prose flex flex-col gap-2">
      {spacing.map(([step, px, width]) => (
        <div key={step} className="flex items-center gap-4 text-caption">
          <code className="w-12 text-foreground">{step}</code>
          <span className="w-12 tabular-nums text-muted-foreground">{px}px</span>
          <span className={`${width} h-3 rounded-sm bg-primary`} />
        </div>
      ))}
    </div>
  );
}

const radii = [
  ['rounded-sm', '4px', 'rounded-sm'],
  ['rounded-md', '6px · botões, campos', 'rounded-md'],
  ['rounded-lg', '10px · cards, diálogos', 'rounded-lg'],
  ['rounded-full', 'pill · CTAs mobile, badges', 'rounded-full'],
] as const;

export function RadiusScale() {
  return (
    <div className="not-prose flex flex-wrap gap-6">
      {radii.map(([name, label, cls]) => (
        <div key={name} className="flex flex-col items-center gap-2 text-caption">
          <span className={`${cls} block size-20 border-2 border-primary bg-card`} />
          <code className="text-foreground">{name}</code>
          <span className="text-muted-foreground">{label}</span>
        </div>
      ))}
    </div>
  );
}

const icons: Array<[LucideIcon, string, string]> = [
  [Search, 'Search', 'Busca'],
  [ShoppingBag, 'ShoppingBag', 'Carrinho'],
  [Heart, 'Heart', 'Favoritar'],
  [ZoomIn, 'ZoomIn', 'Lupa / ampliar arte'],
  [Trash2, 'Trash2', 'Remover item'],
  [ArrowLeft, 'ArrowLeft', 'Voltar (mobile)'],
  [MoreVertical, 'MoreVertical', 'Menu da carteira'],
  [Eye, 'Eye', 'Mostrar senha'],
  [EyeOff, 'EyeOff', 'Ocultar senha'],
  [SlidersHorizontal, 'SlidersHorizontal', 'Filtros'],
  [ShieldCheck, 'ShieldCheck', 'Segurança da carteira (era "W")'],
  [Star, 'Star', 'Criadores em destaque (era "C")'],
  [Bell, 'Bell', 'Alertas de lançamentos (era "D")'],
];

export function IconGrid() {
  return (
    <div className="not-prose grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
      {icons.map(([Icon, name, use]) => (
        <div key={name} className="flex items-center gap-3 rounded-md border bg-card p-3">
          <Icon aria-hidden="true" className="size-6 shrink-0 text-accent-foreground" />
          <div className="flex flex-col text-caption">
            <code className="text-foreground">{name}</code>
            <span className="text-muted-foreground">{use}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
