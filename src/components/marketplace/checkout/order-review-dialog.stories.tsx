import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';
import { eth } from '@/lib/eth';
import { storyQuote } from '@/stories/fixtures/nfts';
import { OrderReviewDialog } from './order-review-dialog';

const dialog = () => screen.findByRole('dialog', { name: 'Revisar pedido' }, { timeout: 3000 });

/** Revisão do pedido: valores da cotação nova, mudanças a aceitar e bloqueios em texto. */
const meta = {
  title: 'Marketplace/Checkout/OrderReviewDialog',
  component: OrderReviewDialog,
  globals: { viewport: { value: 'desktop1440' } },
  args: {
    open: true,
    onOpenChange: fn(),
    quote: storyQuote,
    walletLabel: 'Principal · MetaMask',
    networkLabel: 'Ethereum',
    changes: [],
    acknowledged: false,
    onAcknowledge: fn(),
    canConfirm: true,
    blockReason: null,
    expiresInMs: 105_000,
    onConfirm: fn(),
    onRefresh: fn(),
    onBackToCart: fn(),
  },
} satisfies Meta<typeof OrderReviewDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NoChanges: Story = {
  play: async ({ args }) => {
    const review = within(await dialog());
    // Espera a animação de abertura.
    await waitFor(() => expect(review.getByText('Cotação válida por 1:45')).toBeVisible());
    await userEvent.click(review.getByRole('button', { name: 'Confirmar compra' }));
    await expect(args.onConfirm).toHaveBeenCalled();
  },
};

/** Preço subiu entre o carrinho e a revisão: aceitar antes de confirmar. */
export const PriceChanged: Story = {
  args: {
    quote: { ...storyQuote, total: eth('27.086') },
    changes: [
      {
        id: 'price',
        text: 'O preço de Emerald Ape #042 (edição 1/50) subiu.',
        before: '1.19 ETH',
        after: '1.31 ETH',
        tone: 'up',
      },
      {
        id: 'total',
        text: 'O total do pedido mudou.',
        before: '26.846 ETH',
        after: '27.086 ETH',
        tone: 'up',
      },
    ],
    canConfirm: false,
    blockReason: 'Aceite os novos valores para confirmar.',
  },
  play: async ({ args }) => {
    const review = within(await dialog());
    await expect(review.getByRole('button', { name: 'Confirmar compra' })).toBeDisabled();
    await expect(
      review.getByRole('button', { name: 'Confirmar compra' }),
    ).toHaveAccessibleDescription('Aceite os novos valores para confirmar.');
    await userEvent.click(review.getByRole('button', { name: 'Aceitar novos valores' }));
    await waitFor(() => expect(args.onAcknowledge).toHaveBeenCalled());
  },
};

export const SoldOut: Story = {
  args: {
    changes: [{ id: 'sold', text: 'A edição 1/50 de Emerald Ape #042 esgotou.', tone: 'blocked' }],
    blocked: true,
    canConfirm: false,
    blockReason: 'Alguns itens não estão mais disponíveis. Volte ao carrinho para ajustar.',
  },
  play: async () => {
    const review = within(await dialog());
    await waitFor(() =>
      expect(review.getByRole('button', { name: 'Voltar ao carrinho' })).toBeVisible(),
    );
  },
};

export const CouponExpired: Story = {
  args: {
    quote: { ...storyQuote, coupon: { code: 'KURIO10', status: 'expired', amount: eth('0') } },
    changes: [
      {
        id: 'coupon',
        text: 'O cupom KURIO10 expirou e o desconto saiu do total.',
        tone: 'info',
      },
      {
        id: 'total',
        text: 'O total do pedido mudou.',
        before: '24.163 ETH',
        after: '26.846 ETH',
        tone: 'up',
      },
    ],
    canConfirm: false,
    blockReason: 'Aceite os novos valores para confirmar.',
  },
};

/** `nft.updated` de item do carrinho durante a revisão. */
export const Stale: Story = {
  args: { stale: true, canConfirm: false, blockReason: 'Os valores mudaram. Atualize a revisão.' },
  play: async ({ args }) => {
    const review = within(await dialog());
    await userEvent.click(review.getByRole('button', { name: 'Atualizar valores' }));
    await expect(args.onRefresh).toHaveBeenCalled();
  },
};

export const Expired: Story = {
  args: {
    expired: true,
    expiresInMs: 0,
    canConfirm: false,
    blockReason: 'A cotação expirou. Atualize os valores.',
  },
  play: async () => {
    const review = within(await dialog());
    await waitFor(() => expect(review.getByText('Cotação expirada')).toBeVisible());
  },
};

export const Submitting: Story = {
  args: { submitting: true, canConfirm: false, blockReason: 'Enviando seu pedido…' },
  play: async () => {
    const review = within(await dialog());
    await expect(review.getByRole('button', { name: 'Voltar' })).toBeDisabled();
  },
};

/** Gaveta inferior no mobile, com o mesmo conteúdo. */
export const Mobile: Story = {
  args: { variant: 'drawer' },
  globals: { viewport: { value: 'mobile390' } },
  play: async () => {
    const review = within(await dialog());
    await expect(review.getByRole('button', { name: 'Confirmar compra' })).toBeEnabled();
  },
};
