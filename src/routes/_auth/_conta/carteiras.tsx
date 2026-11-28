import { createFileRoute } from '@tanstack/react-router';
import { WalletsPage } from '@/pages/placeholders';

export const Route = createFileRoute('/_auth/_conta/carteiras')({
  head: () => ({ meta: [{ title: 'Carteiras — Kurio' }] }),
  staticData: { accountSection: 'carteiras', mobileNavItem: 'perfil' },
  component: WalletsPage,
});
