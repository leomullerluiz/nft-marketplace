import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { NftDetailPage } from './nft-detail-page';

/** Detalhe no app real (rota, loader, URL) contra a API simulada. */
const meta = {
  title: 'Pages/NftDetail',
  component: NftDetailPage,
  args: { nftId: 'emerald-ape-042' },
  parameters: { layout: 'fullscreen', appRoutes: true, route: '/nft/emerald-ape-042' },
  globals: { viewport: { value: 'desktop1440' } },
} satisfies Meta<typeof NftDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const heading = (canvas: ReturnType<typeof within>, name: string) =>
  canvas.findByRole('heading', { level: 1, name }, { timeout: 5000 });

/** Escolher 1/50 e adicionar 2 ao carrinho: o contador do header atualiza. */
export const Desktop: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await heading(canvas, 'Emerald Ape #042');
    await userEvent.click(canvas.getByRole('radio', { name: '1/50' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Aumentar' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Adicionar ao carrinho' }));
    await waitFor(() =>
      expect(canvas.getByRole('link', { name: /^Carrinho, \d+ itens?$/ })).not.toHaveAccessibleName(
        'Carrinho, vazio',
      ),
    );
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await heading(canvas, 'Emerald Ape #042');
    await expect(canvas.getByRole('button', { name: 'Comprar NFT' })).toBeVisible();
  },
};

/** Rede lenta: skeleton com as proporções da tela. */
export const Loading: Story = {
  parameters: { mockScenario: 'slow' },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('Carregando NFT…', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  },
};

export const NotFound: Story = {
  parameters: { route: '/nft/nao-existe' },
  play: async ({ canvasElement }) => {
    await heading(within(canvasElement), 'NFT não encontrado');
  },
};

/** 500 no detalhe: erro dentro do layout com "Tentar novamente" (não o 404). */
export const ServerError: Story = {
  parameters: { mockScenario: 'server-error' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('button', { name: 'Tentar novamente' }, { timeout: 10000 }),
    ).toBeVisible();
    await expect(canvas.queryByText('NFT não encontrado')).toBeNull();
  },
};
