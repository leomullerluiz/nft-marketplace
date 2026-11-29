import { createFileRoute, Outlet, useRouterState } from '@tanstack/react-router';
import { useSessionFacade } from '@/facades/session';
import { AccountLayout } from '@/pages/account/account-layout';

/** Área de conta (Perfil, Carteiras, Lista de interesse): navegação própria, sem rodapé. */
export const Route = createFileRoute('/_auth/_conta')({
  staticData: { nav: null, footer: false },
  component: AccountRoute,
});

function AccountRoute() {
  const section = useRouterState({
    select: (state) =>
      state.matches.findLast((match) => match.staticData.accountSection)?.staticData
        .accountSection ?? null,
  });
  const session = useSessionFacade();
  return (
    <AccountLayout active={section} onSignOut={() => void session.logout()}>
      <Outlet />
    </AccountLayout>
  );
}
