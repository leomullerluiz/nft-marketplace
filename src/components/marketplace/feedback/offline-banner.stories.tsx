import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { OfflineBanner } from './offline-banner';

const meta = {
  title: 'Marketplace/Feedback/OfflineBanner',
  component: OfflineBanner,
  args: { status: 'reconnecting' },
} satisfies Meta<typeof OfflineBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Reconnecting: Story = {
  play: async ({ canvasElement }) => {
    const banner = within(canvasElement)
      .getAllByRole('status')
      .find((element) => element.textContent?.includes('Tentando reconectar'));
    await expect(banner).toHaveTextContent('Conexão em tempo real perdida. Tentando reconectar…');
  },
};

/** Navegador sem rede (`navigator.onLine === false`). */
export const Offline: Story = { args: { status: 'offline' } };
