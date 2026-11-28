import type { QueryClient } from '@tanstack/react-query';
import type { User } from '@/contracts';

/**
 * Sessão vista pelo router (guards e header), derivada do `SessionStore` pelo
 * `SessionProvider`. `expired`: a sessão caiu durante o uso; o guard leva ao
 * login com o aviso "Sua sessão expirou".
 */
export type RouterSession =
  | { status: 'anonymous'; user: null }
  | { status: 'expired'; user: null }
  | { status: 'authenticated'; user: User };

export const ANONYMOUS_SESSION: RouterSession = { status: 'anonymous', user: null };

/** Contexto disponível em `beforeLoad` e `loader` de todas as rotas. */
export interface RouterContext {
  queryClient: QueryClient;
  session: RouterSession;
}

/** Item ativo na navegação principal. */
export type MainNavItem = 'inicio' | 'mercado';

declare module '@tanstack/react-router' {
  /** Metadados de layout declarados por rota (`staticData`). */
  interface StaticDataRouteOption {
    /** Item ativo no header (`null`: nenhum, como nas telas de conta). */
    nav?: MainNavItem | null;
    /** Rodapé (Perfil e Carteiras não têm, como no Figma). Padrão: true. */
    footer?: boolean;
    /** Barra inferior mobile (telas com CTA fixo próprio não têm). Padrão: true. */
    mobileNav?: boolean;
    /** Item ativo na barra inferior mobile. */
    mobileNavItem?: 'inicio' | 'favoritos' | 'carrinho' | 'perfil' | null;
    /** Seção ativa na navegação da área de conta. */
    accountSection?: 'perfil' | 'carteiras' | 'favoritos';
  }
}
