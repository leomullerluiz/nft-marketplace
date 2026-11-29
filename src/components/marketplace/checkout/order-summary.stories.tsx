import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { eth } from '@/lib/eth';
import { storyQuote } from '@/stories/fixtures/nfts';
import { OrderSummary } from './order-summary';

const meta = {
  title: 'Marketplace/Checkout/OrderSummary',
  component: OrderSummary,
  globals: { viewport: { value: 'desktop1440' } },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
  args: {
    quote: storyQuote,
    ctaTo: '/checkout/pagamento',
    promo: { onApply: fn(async () => true), onRemove: fn() },
  },
} satisfies Meta<typeof OrderSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Valores do carrinho do Figma: 26.83 + 0.016 = 26.846 ETH (vindos da cotação). */
export const Desktop: Story = {};

/** Rodapé fixo colapsável: total + CTA; expande detalhes e cupom (pill). */
export const Mobile: Story = {
  args: { variant: 'mobile' },
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', { name: /Ver detalhes e cupom/ });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByRole('textbox', { name: 'Código promocional' })).toBeVisible();
  },
};

export const WithPromoApplied: Story = {
  args: {
    quote: {
      ...storyQuote,
      discount: eth('2.683'),
      total: eth('24.163'),
      coupon: { code: 'KURIO10', status: 'applied', amount: eth('2.683') },
    },
    promo: { appliedCode: 'KURIO10', onApply: fn(async () => true), onRemove: fn() },
  },
};

export const InvalidPromo: Story = {
  args: {
    promo: {
      onApply: fn(async () => false),
      onRemove: fn(),
      error: 'Código promocional inválido.',
    },
  },
};

export const ExpiredPromo: Story = {
  args: {
    promo: { onApply: fn(async () => false), onRemove: fn(), error: 'Este código expirou.' },
  },
};

export const Loading: Story = { args: { quote: undefined, loading: true } };

/** Itens indisponíveis: CTA desabilitado com o motivo ligado ao botão. */
export const BlockingIssues: Story = {
  args: { blockedReason: 'Resolva os itens indisponíveis acima para continuar.' },
};
