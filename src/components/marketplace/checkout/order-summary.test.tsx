import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { Quote } from '@/contracts';
import { eth } from '@/lib/eth';
import { renderWithProviders } from '@/test/render';
import { OrderSummary } from './order-summary';

/** Valores "estranhos" de propósito: o resumo mostra o que veio, sem recalcular. */
const QUOTE = {
  id: 'q1',
  hash: 'abcdef12',
  cartVersion: 3,
  network: 'ethereum',
  items: [
    {
      nftId: 'emerald-ape-042',
      editionId: '1-50',
      editionLabel: '1/50',
      name: 'Emerald Ape #042',
      quantity: 1,
      unitPrice: eth('26.83'),
      lineTotal: eth('26.83'),
      available: 3,
    },
  ],
  subtotal: eth('26.83'),
  discount: eth('0'),
  networkFee: eth('0.016000000000000001'),
  total: eth('26.846000000000000001'),
  coupon: null,
  issues: [],
  issuedAt: '2026-07-29T12:00:00.000Z',
  expiresAt: '2026-07-29T12:02:00.000Z',
} satisfies Quote;

const promo = { onApply: vi.fn(async () => true), onRemove: vi.fn() };

describe('OrderSummary', () => {
  it('exibe as strings da cotação (com o valor completo no title)', async () => {
    await renderWithProviders(
      <OrderSummary quote={QUOTE} promo={promo} ctaTo="/checkout/pagamento" />,
    );
    const total = screen.getByText('Total').closest('div')!;
    expect(within(total).getByText('26.846 ETH').closest('[title]')).toHaveAttribute(
      'title',
      '26.846000000000000001 ETH',
    );
    expect(screen.getByText('0.016 ETH').closest('[title]')).toHaveAttribute(
      'title',
      '0.016000000000000001 ETH',
    );
    // Leitores de tela: vírgula decimal.
    expect(within(total).getByText('26,846 ETH')).toHaveClass('sr-only');
    expect(screen.getByText('Taxa estimada · Ethereum')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Conectar e finalizar' })).toHaveAttribute(
      'href',
      '/checkout/pagamento',
    );
  });

  it('CTA desabilitado com motivo acessível', async () => {
    await renderWithProviders(
      <OrderSummary
        quote={QUOTE}
        promo={promo}
        ctaTo="/checkout/pagamento"
        blockedReason="Resolva os itens indisponíveis acima para continuar."
      />,
    );
    const cta = screen.getByRole('button', { name: 'Conectar e finalizar' });
    expect(cta).toBeDisabled();
    expect(cta).toHaveAccessibleDescription('Resolva os itens indisponíveis acima para continuar.');
  });

  it('atualizando: números com aria-busy; carregando: skeleton', async () => {
    const { rerender } = await renderWithProviders(
      <OrderSummary quote={QUOTE} refreshing promo={promo} ctaTo="/checkout/pagamento" />,
    );
    expect(screen.getByText('Subtotal').closest('dl')).toHaveAttribute('aria-busy', 'true');
    rerender(<OrderSummary quote={undefined} loading promo={promo} ctaTo="/checkout/pagamento" />);
    expect(screen.getByText('Calculando valores…')).toBeInTheDocument();
  });

  it('sem violações de acessibilidade', async () => {
    const { container } = await renderWithProviders(
      <OrderSummary quote={QUOTE} promo={promo} ctaTo="/checkout/pagamento" />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
