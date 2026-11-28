import { describe, expect, it } from 'vitest';
import tailwindConfig from '../../tailwind.config.ts?raw';
import { fontSizeDocs, fontSizeNames, fontSizeScale, remToPx } from './typography';

describe('escala tipográfica', () => {
  it('reproduz os tamanhos e entrelinhas do Figma em px', () => {
    const inPx = Object.fromEntries(
      fontSizeNames.map((name) => {
        const [size, { lineHeight }] = fontSizeScale[name];
        return [name, `${remToPx(size)}/${remToPx(lineHeight)}`];
      }),
    );
    expect(inPx).toEqual({
      display: '43/70',
      'display-sm': '32/40',
      heading: '28/32',
      title: '22/28',
      'body-lg': '18/24',
      body: '15/22',
      caption: '13/18',
      tiny: '11/16',
    });
  });

  it('todo tamanho tem origem no Figma e uso documentados', () => {
    expect(Object.keys(fontSizeDocs).sort()).toEqual([...fontSizeNames].sort());
  });

  it('o tailwind.config usa esta escala (sem cópia local)', () => {
    expect(tailwindConfig).toContain("from './src/styles/typography'");
    expect(tailwindConfig).toMatch(/fontSize:\s*fontSizeScale/);
  });

  it('remToPx arredonda para pixel inteiro', () => {
    expect(remToPx('0.9375rem')).toBe(15);
    expect(remToPx('2.6875rem')).toBe(43);
  });
});
