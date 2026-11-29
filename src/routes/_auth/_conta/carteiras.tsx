import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { WalletsPage } from '@/pages/account/wallets-page';

/** `?redirect=/checkout/pagamento`: veio do pagamento sem carteira (só esse destino é aceito). */
const SearchSchema = z.object({
  redirect: z.literal('/checkout/pagamento').optional().catch(undefined),
});

export const Route = createFileRoute('/_auth/_conta/carteiras')({
  validateSearch: SearchSchema,
  head: () => ({ meta: [{ title: 'Carteiras — Kurio' }] }),
  staticData: { accountSection: 'carteiras', mobileNavItem: 'perfil' },
  component: WalletsRoute,
});

function WalletsRoute() {
  const { redirect } = Route.useSearch();
  return <WalletsPage returnTo={redirect} />;
}
