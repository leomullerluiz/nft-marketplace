/**
 * Escala tipográfica do Figma (SPEC-02), em rem para respeitar o zoom de texto.
 * Consumida pelo tailwind.config.ts (classes `text-*`), pelo `cn`
 * (tailwind-merge) e pelas stories de Foundations.
 */
export const fontSizeScale = {
  display: ['2.6875rem', { lineHeight: '4.375rem', fontWeight: '700' }],
  'display-sm': ['2rem', { lineHeight: '2.5rem', fontWeight: '700' }],
  heading: ['1.75rem', { lineHeight: '2rem', fontWeight: '700' }],
  title: ['1.375rem', { lineHeight: '1.75rem', fontWeight: '500' }],
  'body-lg': ['1.125rem', { lineHeight: '1.5rem', fontWeight: '500' }],
  body: ['0.9375rem', { lineHeight: '1.375rem', fontWeight: '400' }],
  caption: ['0.8125rem', { lineHeight: '1.125rem', fontWeight: '400' }],
  tiny: ['0.6875rem', { lineHeight: '1rem', fontWeight: '500' }],
} satisfies Record<string, [string, { lineHeight: string; fontWeight: string }]>;

export type FontSize = keyof typeof fontSizeScale;

export const fontSizeNames = Object.keys(fontSizeScale) as FontSize[];

/** Origem no Figma e uso de cada tamanho (documentação). */
export const fontSizeDocs: Record<FontSize, { figma: string; use: string }> = {
  display: { figma: 'Display/43 Bold', use: 'Título do hero' },
  'display-sm': { figma: 'Display/32 Bold', use: 'Títulos de página' },
  heading: { figma: 'Heading 28, 26, 24', use: 'Títulos de seção' },
  title: { figma: 'Title 23–20', use: 'Nome do NFT, títulos de card grande' },
  'body-lg': { figma: 'Body Large 19–16', use: 'Preços em destaque, botões grandes' },
  body: { figma: 'Body 15–14', use: 'Texto corrido, labels' },
  caption: { figma: 'Caption 13–12', use: 'Metadados, datas, contadores' },
  tiny: { figma: 'Tiny 11–9', use: 'Badges, chips, copyright' },
};

/** Converte rem em px (base 16) para exibição. */
export function remToPx(rem: string): number {
  return Math.round(parseFloat(rem) * 16);
}
