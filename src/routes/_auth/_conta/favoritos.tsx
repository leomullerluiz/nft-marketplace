import { createFileRoute } from '@tanstack/react-router';
import { FavoritesPage } from '@/pages/placeholders';

export const Route = createFileRoute('/_auth/_conta/favoritos')({
  head: () => ({ meta: [{ title: 'Lista de interesse — Kurio' }] }),
  staticData: { accountSection: 'favoritos', mobileNavItem: 'favoritos' },
  component: FavoritesPage,
});
