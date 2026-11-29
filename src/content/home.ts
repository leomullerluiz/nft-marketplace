/**
 * Textos e imagens editoriais da Início (Figma). As imagens são ilustrações
 * SVG geradas (placeholders até a exportação dos assets do Figma).
 */
import type { ImageRef } from '@/contracts';

function illustration(
  alt: string,
  colors: [string, string, string],
  width = 640,
  height = 400,
): ImageRef {
  const [background, primary, accent] = colors;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect width="160" height="100" fill="${background}"/><circle cx="118" cy="38" r="26" fill="${primary}"/><rect x="18" y="52" width="70" height="30" rx="4" fill="${accent}" opacity=".85"/><path d="M0 92 L60 64 L110 86 L160 70 L160 100 L0 100Z" fill="${primary}" opacity=".35"/></svg>`;
  return {
    src: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    alt,
    width,
    height,
  };
}

export const HERO_COPY = {
  greeting: 'Bem-vindo à Kurio',
  title: 'Seja dono do futuro da arte digital',
  /** Título do hero no mobile (Figma). */
  mobileTitle: 'Seja dono da cultura digital',
  text: 'Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione, acompanhe a procedência e monte sua coleção com segurança.',
  cta: 'Explorar',
} as const;

export interface PromoContent {
  id: string;
  title: string;
  description: string;
  image: ImageRef;
  /** Catálogo já filtrado. */
  search: { aba?: 'novos' | 'em-alta'; colecoes?: string[] };
}

export const PROMOS: PromoContent[] = [
  {
    id: 'genesis',
    title: 'Lançamentos gênesis de edição limitada',
    description: 'Edições numeradas de novos criadores, direto da primeira cunhagem.',
    image: illustration('Ilustração de lançamentos em edição limitada', [
      '#241612',
      '#D28A4C',
      '#F0805F',
    ]),
    search: { aba: 'novos' },
  },
  {
    id: 'curadoria',
    title: 'Arte digital selecionada e muito mais',
    description: 'Arte digital escolhida pela curadoria Kurio, com procedência verificada.',
    image: illustration('Ilustração de arte digital selecionada', [
      '#2F1D15',
      '#E3A44E',
      '#00A66C',
    ]),
    search: { colecoes: ['arte-digital'] },
  },
];

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  /** ISO (exibido como "12 jul 2026"). */
  date: string;
  readingMinutes: number;
  image: ImageRef;
}

export const BLOG = {
  title: 'Diário da Cunhagem',
  subtitle: 'Guias e histórias para colecionar com confiança.',
  posts: [
    {
      id: 'propriedade',
      title: 'Como funciona a propriedade de NFTs',
      excerpt:
        'O que você realmente compra ao adquirir um NFT e como a procedência fica registrada.',
      date: '2026-07-12',
      readingMinutes: 5,
      image: illustration('', ['#241612', '#CFB28C', '#D28A4C'], 320, 200),
    },
    {
      id: 'artistas',
      title: '10 artistas digitais para acompanhar',
      excerpt: 'Criadores emergentes que estão redefinindo a arte generativa e 3D.',
      date: '2026-07-05',
      readingMinutes: 7,
      image: illustration('', ['#140D0A', '#F0805F', '#E3A44E'], 320, 200),
    },
    {
      id: 'raridade',
      title: 'Raridade, atributos e procedência',
      excerpt: 'Como ler os atributos de uma peça e entender o que a torna rara.',
      date: '2026-06-28',
      readingMinutes: 6,
      image: illustration('', ['#3F2319', '#00A66C', '#CFB28C'], 320, 200),
    },
    {
      id: 'carteira',
      title: 'Como proteger sua carteira',
      excerpt: 'Boas práticas para guardar sua frase de recuperação e evitar golpes.',
      date: '2026-06-20',
      readingMinutes: 4,
      image: illustration('', ['#241612', '#B39463', '#F0805F'], 320, 200),
    },
  ] satisfies BlogPost[],
};
