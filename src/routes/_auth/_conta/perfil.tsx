import { createFileRoute } from '@tanstack/react-router';
import { ProfilePage } from '@/pages/account/profile-page';

export const Route = createFileRoute('/_auth/_conta/perfil')({
  head: () => ({ meta: [{ title: 'Meu perfil — Kurio' }] }),
  staticData: { accountSection: 'perfil', mobileNavItem: 'perfil' },
  component: ProfilePage,
});
