/**
 * Conteúdo editorial do rodapé (textos do Figma). Não é dado de API.
 * `href` ausente = página fora do escopo da entrega (fica indisponível, sem
 * simular sucesso).
 */
export const FOOTER_HIGHLIGHTS = [
  {
    icon: 'shield',
    title: 'Segurança da carteira',
    text: 'Suas chaves continuam com você. A Kurio nunca pede sua frase de recuperação.',
  },
  {
    icon: 'star',
    title: 'Criadores em destaque',
    text: 'Curadoria semanal de artistas emergentes e consagrados.',
  },
  {
    icon: 'bell',
    title: 'Alertas de lançamentos',
    text: 'Receba os drops de edição limitada antes de todo mundo.',
  },
] as const;

export interface FooterLink {
  label: string;
  /** Rota interna da aplicação; sem `href`, o item fica indisponível. */
  href?: '/perfil' | '/carteiras' | '/favoritos' | '/' | '/carrinho';
}

export const FOOTER_COLUMNS: Array<{ title: string; links: FooterLink[] }> = [
  {
    title: 'Meu perfil',
    links: [
      { label: 'Dados do perfil', href: '/perfil' },
      { label: 'Carteiras', href: '/carteiras' },
      { label: 'Lista de interesse', href: '/favoritos' },
      { label: 'Carrinho', href: '/carrinho' },
    ],
  },
  {
    title: 'Central de ajuda',
    links: [
      { label: 'Perguntas frequentes' },
      { label: 'Como comprar' },
      { label: 'Fale conosco' },
    ],
  },
  {
    title: 'Coleções',
    links: [
      { label: 'Todas as coleções', href: '/' },
      { label: 'Lançamentos' },
      { label: 'Em alta' },
    ],
  },
  {
    title: 'Kurio',
    links: [{ label: 'Sobre' }, { label: 'Termos de uso' }, { label: 'Privacidade' }],
  },
];

export const FOOTER_SOCIAL = [
  { label: 'X', href: 'https://x.com' },
  { label: 'Instagram', href: 'https://www.instagram.com' },
  { label: 'Discord', href: 'https://discord.com' },
] as const;

export const FOOTER_WALLETS = ['MetaMask', 'WalletConnect', 'Coinbase'] as const;

export const FOOTER_BRAND = {
  slogan: 'Arte digital com procedência, do criador para a sua carteira.',
  email: 'contato@kurio.example',
  phone: '+55 (11) 4000-0000',
  copyright: '© 2026 Kurio. Todos os direitos reservados.',
};

export const UNAVAILABLE_MESSAGE = 'Indisponível nesta demonstração';
