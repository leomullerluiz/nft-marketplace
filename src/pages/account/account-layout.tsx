import type { ReactNode } from 'react';
import { AccountSidebar, type AccountSection } from '@/components/layout/account-sidebar';
import { MobileTopBar } from '@/components/layout/mobile-top-bar';

const MOBILE_TITLES: Record<AccountSection, string> = {
  perfil: 'Meu perfil',
  carteiras: 'Carteiras',
  favoritos: 'Lista de interesse',
};

/** Área de conta: navegação lateral (desktop) ou rolável no topo (mobile). */
export function AccountLayout({
  active,
  onSignOut,
  children,
}: {
  active: AccountSection | null;
  onSignOut?: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <MobileTopBar title={active ? MOBILE_TITLES[active] : 'Minha conta'} backTo="/" />
      <div className="container flex flex-col gap-6 py-4 md:flex-row md:gap-12 md:py-10">
        <AccountSidebar active={active} onSignOut={onSignOut} className="shrink-0" />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </>
  );
}
