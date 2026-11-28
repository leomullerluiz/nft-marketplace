import { describe, expect, it } from 'vitest';
import css from '@/index.css?raw';
import tailwindConfig from '../../tailwind.config.ts?raw';
import {
  colorTokens,
  contrastPairs,
  contrastRatio,
  hexToHslTriplet,
  type ColorToken,
} from './tokens';

/** Lê as variáveis `--nome: H S% L%;` do primeiro bloco `:root` do CSS. */
function readCssColorVars(source: string): Map<string, [number, number, number]> {
  const root = /:root\s*{([\s\S]*?)}/.exec(source)?.[1] ?? '';
  const vars = new Map<string, [number, number, number]>();
  for (const match of root.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*;/g)) {
    vars.set(match[1]!, [Number(match[2]), Number(match[3]), Number(match[4])]);
  }
  return vars;
}

const cssVars = readCssColorVars(css);
const tokenNames = Object.keys(colorTokens) as ColorToken[];

describe('tokens de cor', () => {
  it.each(tokenNames)('--%s no CSS corresponde ao hex de tokens.ts', (name) => {
    const actual = cssVars.get(name);
    expect(actual, `--${name} ausente em src/index.css`).toBeDefined();
    const expected = hexToHslTriplet(colorTokens[name].hex);
    // CSS arredonda para 1 casa; matiz é irrelevante em cinzas (saturação 0).
    if (expected[1] > 0) expect(actual![0]).toBeCloseTo(expected[0], 0);
    expect(actual![1]).toBeCloseTo(expected[1], 0);
    expect(actual![2]).toBeCloseTo(expected[2], 0);
  });

  it('não há cor no CSS sem registro em tokens.ts', () => {
    const unregistered = [...cssVars.keys()].filter((name) => !(name in colorTokens));
    expect(unregistered).toEqual([]);
  });

  it('toda cor referenciada no tailwind.config existe no CSS', () => {
    const referenced = [...tailwindConfig.matchAll(/token\('([\w-]+)'\)/g)].map((m) => m[1]!);
    expect(referenced.length).toBeGreaterThan(20);
    expect(referenced.filter((name) => !cssVars.has(name))).toEqual([]);
  });
});

describe('contraste WCAG', () => {
  it.each(contrastPairs.map((p) => [p.fg, p.bg, p.min, p.use] as const))(
    '%s sobre %s ≥ %s:1 (%s)',
    (fg, bg, min) => {
      const ratio = contrastRatio(colorTokens[fg].hex, colorTokens[bg].hex);
      expect(ratio).toBeGreaterThanOrEqual(min);
    },
  );

  it('documenta por que os tokens do Figma foram ajustados', () => {
    // Error e Border Soft do Figma reprovam; os ajustes existem por isso.
    expect(contrastRatio(colorTokens.destructive.hex, colorTokens.background.hex)).toBeLessThan(
      4.5,
    );
    expect(contrastRatio(colorTokens.input.hex, colorTokens.background.hex)).toBeLessThan(3);
    expect(
      contrastRatio(colorTokens['destructive-foreground'].hex, colorTokens.destructive.hex),
    ).toBeLessThan(4.5);
  });
});

describe('contrastRatio', () => {
  it('calcula os extremos e é simétrico', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#D28A4C', '#140D0A')).toBeCloseTo(contrastRatio('#140D0A', '#D28A4C'));
  });
});

describe('hexToHslTriplet', () => {
  it.each([
    ['#FFFFFF', [0, 0, 100]],
    ['#000000', [0, 0, 0]],
    ['#FF0000', [0, 100, 50]],
    ['#00FF00', [120, 100, 50]],
    ['#0000FF', [240, 100, 50]],
  ] as const)('%s → %j', (hex, expected) => {
    const [h, s, l] = hexToHslTriplet(hex);
    expect(h).toBeCloseTo(expected[0]);
    expect(s).toBeCloseTo(expected[1]);
    expect(l).toBeCloseTo(expected[2]);
  });
});
