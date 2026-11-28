/**
 * Fonte de verdade das cores Kurio (Figma "Color styles").
 *
 * O CSS (`src/index.css`) declara os mesmos valores em HSL, no formato que o
 * Tailwind consome (`hsl(var(--token))`). O teste `tokens.test.ts` garante que
 * os dois lados não divergem e que os pares de contraste continuam em AA.
 */
export const colorTokens = {
  background: { hex: '#140D0A', figma: 'Color/Ink', use: 'Fundo da página' },
  foreground: { hex: '#F5F1EB', figma: 'Color/Foreground', use: 'Texto principal' },
  card: { hex: '#241612', figma: 'Color/Surface Card', use: 'Cards, sidebar de filtros, campos' },
  'card-foreground': { hex: '#F5F1EB', figma: 'Color/Foreground', use: 'Texto sobre card' },
  popover: { hex: '#2F1D15', figma: 'Color/Surface Raised', use: 'Popovers, menus, toasts' },
  'popover-foreground': { hex: '#F5F1EB', figma: 'Color/Foreground', use: 'Texto sobre popover' },
  primary: { hex: '#D28A4C', figma: 'Color/Primary', use: 'Botão primário, aba ativa' },
  'primary-foreground': { hex: '#140D0A', figma: 'Color/Ink', use: 'Texto sobre primário' },
  'primary-light': { hex: '#DD9A5F', figma: 'Color/Primary Light', use: 'Hover do primário' },
  'primary-dark': { hex: '#C47B3E', figma: 'Color/Primary Dark', use: 'Pressed do primário' },
  secondary: { hex: '#38220F', figma: 'Color/Surface Dark', use: 'Faixa do rodapé' },
  'secondary-foreground': {
    hex: '#F5F1EB',
    figma: 'Color/Foreground',
    use: 'Texto sobre secondary',
  },
  muted: { hex: '#2F1D15', figma: 'Color/Surface Raised', use: 'Superfícies neutras, skeleton' },
  'muted-foreground': { hex: '#CFB28C', figma: 'Text/Secondary', use: 'Descrições, metadados' },
  accent: { hex: '#2F1D15', figma: 'Color/Surface Raised', use: 'Hover de itens' },
  'accent-foreground': { hex: '#E89B55', figma: 'Text/Accent', use: 'Preços em ETH, links' },
  destructive: { hex: '#ED1B2E', figma: 'Color/Error', use: 'Bordas e ícones de erro' },
  'destructive-text': { hex: '#FF5C6B', figma: '— (ajuste a11y)', use: 'Texto de erro' },
  'destructive-strong': {
    hex: '#D21F30',
    figma: '— (ajuste a11y)',
    use: 'Fundo do botão destrutivo',
  },
  'destructive-foreground': { hex: '#FFFFFF', figma: 'Color/White', use: 'Texto sobre erro' },
  border: { hex: '#3F2319', figma: 'Color/Border', use: 'Divisórias, bordas de card' },
  input: { hex: '#55321F', figma: 'Color/Border Soft', use: 'Divisórias decorativas' },
  'input-strong': { hex: '#8A5A3C', figma: '— (ajuste a11y)', use: 'Borda de campos' },
  ring: { hex: '#D28A4C', figma: 'Color/Primary', use: 'Anel de foco' },
  success: { hex: '#00A66C', figma: 'Color/Success', use: 'Pedido confirmado' },
  amber: { hex: '#E3A44E', figma: 'Color/Amber', use: 'Estrelas, badge RARO' },
  coral: { hex: '#F0805F', figma: 'Text/Coral', use: 'Obrigatório, promoção, alerta' },
  'surface-elevated': { hex: '#FBFBFB', figma: 'Color/Background Elevated', use: 'Fundo da arte' },
  'text-strong': { hex: '#F7F3EC', figma: 'Text/Primary', use: 'Texto de alto contraste' },
  'ink-secondary': { hex: '#B39463', figma: 'Color/Secondary', use: 'Texto/ícone secundário' },
} as const satisfies Record<string, { hex: `#${string}`; figma: string; use: string }>;

export type ColorToken = keyof typeof colorTokens;

/** Pares de cor usados de fato na interface, com o mínimo WCAG exigido. */
export const contrastPairs: ReadonlyArray<{
  fg: ColorToken;
  bg: ColorToken;
  min: 4.5 | 3;
  use: string;
}> = [
  { fg: 'foreground', bg: 'background', min: 4.5, use: 'Texto principal' },
  { fg: 'foreground', bg: 'card', min: 4.5, use: 'Texto em card' },
  { fg: 'popover-foreground', bg: 'popover', min: 4.5, use: 'Texto em popover/toast' },
  { fg: 'text-strong', bg: 'card', min: 4.5, use: 'Títulos em card' },
  { fg: 'muted-foreground', bg: 'background', min: 4.5, use: 'Metadados na página' },
  { fg: 'muted-foreground', bg: 'card', min: 4.5, use: 'Metadados em card, placeholder' },
  { fg: 'muted-foreground', bg: 'popover', min: 4.5, use: 'Descrição de toast' },
  { fg: 'accent-foreground', bg: 'background', min: 4.5, use: 'Links e preços na página' },
  { fg: 'accent-foreground', bg: 'card', min: 4.5, use: 'Preços em card' },
  { fg: 'accent-foreground', bg: 'popover', min: 4.5, use: 'Item de menu em hover' },
  { fg: 'ink-secondary', bg: 'card', min: 4.5, use: 'Texto secundário' },
  { fg: 'coral', bg: 'card', min: 4.5, use: 'Preço promocional, asterisco' },
  { fg: 'coral', bg: 'background', min: 4.5, use: 'Asterisco de obrigatório' },
  { fg: 'success', bg: 'card', min: 4.5, use: 'Status confirmado' },
  { fg: 'destructive-text', bg: 'background', min: 4.5, use: 'Mensagem de erro' },
  { fg: 'destructive-text', bg: 'card', min: 4.5, use: 'Mensagem de erro em card' },
  { fg: 'primary-foreground', bg: 'primary', min: 4.5, use: 'Texto do botão primário' },
  { fg: 'primary-foreground', bg: 'primary-light', min: 4.5, use: 'Botão primário em hover' },
  { fg: 'primary-foreground', bg: 'primary-dark', min: 4.5, use: 'Botão primário pressionado' },
  { fg: 'primary-foreground', bg: 'amber', min: 4.5, use: 'Badge RARO' },
  { fg: 'destructive-foreground', bg: 'destructive-strong', min: 4.5, use: 'Botão destrutivo' },
  { fg: 'input-strong', bg: 'background', min: 3, use: 'Borda de campo na página' },
  { fg: 'input-strong', bg: 'card', min: 3, use: 'Borda de campo em card' },
  { fg: 'ring', bg: 'background', min: 3, use: 'Anel de foco' },
  { fg: 'ring', bg: 'card', min: 3, use: 'Anel de foco em card' },
  { fg: 'destructive', bg: 'card', min: 3, use: 'Borda de campo inválido' },
  { fg: 'amber', bg: 'card', min: 3, use: 'Estrelas de avaliação' },
];

function channelToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const value = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => channelToLinear(parseInt(value.slice(i, i + 2), 16)));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Razão de contraste WCAG 2.x entre duas cores hex (1 a 21). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

/** Converte hex para o formato de variável do shadcn: "H S% L%". */
export function hexToHslTriplet(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}
