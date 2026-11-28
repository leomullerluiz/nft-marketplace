import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { SiteFooter } from './site-footer';

const meta = {
  title: 'Layout/SiteFooter',
  component: SiteFooter,
  parameters: { layout: 'fullscreen' },
  args: { newsletterStatus: 'idle', newsletterError: null, onSubscribe: fn() },
} satisfies Meta<typeof SiteFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  globals: { viewport: { value: 'desktop1440' } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText('Receba os lançamentos');
    await userEvent.type(input, 'invalido');
    await userEvent.click(canvas.getByRole('button', { name: 'Enviar' }));
    await expect(args.onSubscribe).not.toHaveBeenCalled();
    await expect(input).toHaveAttribute('aria-invalid', 'true');

    await userEvent.clear(input);
    await userEvent.type(input, 'ana@kurio.dev');
    await userEvent.click(canvas.getByRole('button', { name: 'Enviar' }));
    await expect(args.onSubscribe).toHaveBeenCalledWith('ana@kurio.dev');
  },
};

export const Subscribed: Story = { args: { newsletterStatus: 'success' } };

export const SubscribeError: Story = {
  args: { newsletterStatus: 'error', newsletterError: 'Informe um e-mail válido' },
};

export const Mobile: Story = { globals: { viewport: { value: 'mobile390' } } };
