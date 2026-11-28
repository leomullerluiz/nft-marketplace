/** Larguras avaliadas no enunciado (§8) + os frames do Figma (414 e 1440). */
export const kurioViewports = {
  mobile390: { name: 'Mobile 390', styles: { width: '390px', height: '844px' }, type: 'mobile' },
  mobile414: {
    name: 'Mobile 414 (Figma)',
    styles: { width: '414px', height: '896px' },
    type: 'mobile',
  },
  tablet768: { name: 'Tablet 768', styles: { width: '768px', height: '1024px' }, type: 'tablet' },
  desktop1440: {
    name: 'Desktop 1440 (Figma)',
    styles: { width: '1440px', height: '900px' },
    type: 'desktop',
  },
} as const;
