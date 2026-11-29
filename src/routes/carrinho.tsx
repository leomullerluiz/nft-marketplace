import { createFileRoute } from '@tanstack/react-router';
import { CartPage } from '@/pages/cart/cart-page';

export const Route = createFileRoute('/carrinho')({
  head: () => ({ meta: [{ title: 'Carrinho — Kurio' }] }),
  staticData: { nav: 'mercado', mobileNav: false },
  component: CartPage,
});
