import { lazy, Suspense } from 'react';
import { Outlet, useNavigate, useRouteContext, useRouterState } from '@tanstack/react-router';
import { useDocumentHead, useRouteFocus } from '@/app/document-head';
import { AUTH_DIALOGS } from '@/app/search-params';
import { SkipLink } from '@/components/layout/basics';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { useCartCount } from '@/facades/cart';
import { OfflineBanner, RealtimeChangeBanner } from '@/components/marketplace/feedback';
import { useApplyPendingFavorite } from '@/facades/favorites';
import { useRealtimeChanges, useRealtimeStatus } from '@/facades/realtime';
import { useNewsletterFacade } from '@/facades/newsletter';
import { useSessionFacade } from '@/facades/session';
import { withoutAuthParams } from '@/lib/auth-href';
import { cn } from '@/lib/utils';
import type { AuthDialogMode } from '../auth/auth-dialog-container';

/**
 * Login/cadastro sob demanda (SPEC-21): o diálogo e o react-hook-form só
 * descem quando ele abre, fora do bundle inicial.
 */
const AuthDialogContainer = lazy(() =>
  import('../auth/auth-dialog-container').then((module) => ({
    default: module.AuthDialogContainer,
  })),
);

/** Flags de layout da rota mais profunda que as declara (`staticData`). */
function useLayoutFlags() {
  return useRouterState({
    select: (state) => {
      let nav: 'inicio' | 'mercado' | null = null;
      let footer = true;
      let mobileNav = true;
      let mobileNavItem: 'inicio' | 'favoritos' | 'carrinho' | 'perfil' | null = null;
      for (const match of state.matches) {
        const data = match.staticData;
        if (data.nav !== undefined) nav = data.nav;
        if (data.footer !== undefined) footer = data.footer;
        if (data.mobileNav !== undefined) mobileNav = data.mobileNav;
        if (data.mobileNavItem !== undefined) mobileNavItem = data.mobileNavItem;
      }
      // `/#catalogo` é a seção do mercado: Mercado no header, Explorar na barra inferior.
      const { pathname, hash } = state.location;
      if (pathname === '/' && hash === 'catalogo') {
        nav = 'mercado';
        mobileNavItem = null;
      }
      return {
        nav,
        footer,
        mobileNav,
        mobileNavItem,
        href: withoutAuthParams(state.location.href),
      };
    },
    structuralSharing: true,
  });
}

/** Diálogo de login aberto: pelas rotas `/entrar`/`/cadastro` ou por `?auth=`. */
function useAuthDialog(): { tab: 'entrar' | 'cadastro'; mode: AuthDialogMode } | null {
  return useRouterState({
    select: ({ location }) => {
      if (location.pathname === '/entrar') return { tab: 'entrar', mode: 'route' } as const;
      if (location.pathname === '/cadastro') return { tab: 'cadastro', mode: 'route' } as const;
      const auth = (location.search as { auth?: unknown }).auth;
      const tab = AUTH_DIALOGS.find((value) => value === auth);
      return tab ? ({ tab, mode: 'overlay' } as const) : null;
    },
    structuralSharing: true,
  });
}

/**
 * Layout raiz: pular para o conteúdo, header, `<main id="conteudo">`, rodapé e
 * barra inferior mobile. Cada rota liga/desliga partes via `staticData`.
 */
export function AppShell() {
  const { session } = useRouteContext({ from: '__root__' });
  const flags = useLayoutFlags();
  const authDialog = useAuthDialog();
  const sessionFacade = useSessionFacade();
  const navigate = useNavigate();
  const realtimeStatus = useRealtimeStatus();
  const realtimeChanges = useRealtimeChanges();
  const cartCount = useCartCount(session.user?.id ?? null);
  const newsletter = useNewsletterFacade();

  useDocumentHead();
  // Favorito clicado como visitante: aplicado assim que a pessoa entra.
  useApplyPendingFavorite();
  useRouteFocus();

  const user = session.user
    ? { displayName: session.user.displayName, avatarUrl: session.user.avatarUrl }
    : null;

  return (
    <div className="flex min-h-screen flex-col">
      <SkipLink />
      <SiteHeader
        activeNav={flags.nav}
        cartCount={cartCount}
        user={user}
        currentHref={flags.href}
        onSignOut={() => void sessionFacade.logout()}
        onSearch={(term) =>
          void navigate({ to: '/', search: { busca: term || undefined }, hash: 'catalogo' })
        }
      />
      {(realtimeStatus === 'reconnecting' || realtimeStatus === 'offline') && (
        <OfflineBanner status={realtimeStatus} />
      )}
      <RealtimeChangeBanner changes={realtimeChanges.changes} onDismiss={realtimeChanges.dismiss} />
      {/* Altura mínima de uma tela: o rodapé começa abaixo da dobra e não "pula"
          quando o skeleton dá lugar ao conteúdo (CLS, SPEC-21). */}
      <main
        id="conteudo"
        className={cn('min-h-[100dvh] flex-1', flags.mobileNav && 'pb-24 md:pb-0')}
      >
        <Outlet />
      </main>
      {flags.footer && (
        <SiteFooter
          newsletterStatus={newsletter.status}
          newsletterError={newsletter.errorMessage}
          onSubscribe={newsletter.subscribe}
        />
      )}
      {flags.mobileNav && <MobileBottomNav active={flags.mobileNavItem} cartCount={cartCount} />}
      {/* Fora do <main>: o conteúdo ao fundo fica inerte enquanto o diálogo está aberto. */}
      {authDialog && session.status !== 'authenticated' && (
        <Suspense fallback={null}>
          <AuthDialogContainer tab={authDialog.tab} mode={authDialog.mode} />
        </Suspense>
      )}
    </div>
  );
}
