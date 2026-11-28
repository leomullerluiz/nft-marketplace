/**
 * Arte placeholder das NFTs: SVG gerado por semente (data URI), até a
 * exportação dos assets do Figma (SPEC-02). Paleta derivada dos tokens Kurio.
 * Substituição documentada no ARCHITECTURE.md.
 */
import type { ImageRef } from '@/contracts';
import type { Random } from '../utils/random';

const PALETTES = [
  ['#D28A4C', '#38220F', '#F5F1EB'],
  ['#E3A44E', '#241612', '#F0805F'],
  ['#00A66C', '#140D0A', '#E89B55'],
  ['#F0805F', '#2F1D15', '#CFB28C'],
  ['#B39463', '#140D0A', '#DD9A5F'],
  ['#C47B3E', '#3F2319', '#FBFBFB'],
] as const;

export function nftArt(random: Random, alt: string, size = 640): ImageRef {
  const [primary, background, accent] = random.pick(PALETTES);
  const cx = random.int(25, 75);
  const cy = random.int(25, 75);
  const r = random.int(18, 34);
  const rotation = random.int(0, 359);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${background}"/><g transform="rotate(${rotation} 50 50)"><rect x="12" y="12" width="76" height="76" rx="6" fill="none" stroke="${accent}" stroke-width="1.5" opacity=".5"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${primary}"/><circle cx="${100 - cx}" cy="${100 - cy}" r="${Math.round(r / 2)}" fill="${accent}" opacity=".85"/></g></svg>`;
  return {
    src: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    alt,
    width: size,
    height: size,
  };
}
