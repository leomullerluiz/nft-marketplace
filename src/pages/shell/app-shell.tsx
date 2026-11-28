import { Outlet, useNavigate, useRouteContext, useRouterState } from '@tanstack/react-router';
import { useDocumentHead, useRouteFocus } from '@/app/document-head';
import { SkipLink } from '@/components/layout/basics';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { useCartCount } from '@/facades/cart';
import { useNewsletterFacade } from '@/facades/newsletter';
import { cn } from '@/lib/utils';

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
      return { nav, footer, mobileNav, mobileNavItem, href: state.location.href };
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
  const navigate = useNavigate();
  const cartCount = useCartCount(session.user?.id ?? null);
  const newsletter = useNewsletterFacade();

  useDocumentHead();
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
        onSearch={(term) =>
          void navigate({ to: '/', search: { busca: term || undefined }, hash: 'catalogo' })
        }
      />
      <main id="conteudo" className={cn('flex-1', flags.mobileNav && 'pb-24 md:pb-0')}>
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
    </div>
  );
}
