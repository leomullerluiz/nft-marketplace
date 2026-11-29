import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ProfilePage } from './profile-page';

/** `/perfil` no app real, com login de verdade na API simulada. */
const meta = {
  title: 'Pages/Profile',
  component: ProfilePage,
  parameters: { layout: 'fullscreen', appRoutes: true, route: '/perfil', loginAs: 'ana' },
  globals: { viewport: { value: 'desktop1440' } },
} satisfies Meta<typeof ProfilePage>;

export default meta;
type Story = StoryObj<typeof meta>;

const form = (canvas: ReturnType<typeof within>) =>
  canvas.findByRole('form', { name: 'Perfil do colecionador' }, { timeout: 5000 });

export const Desktop: Story = {
  play: async ({ canvasElement }) => {
    await expect(await form(within(canvasElement))).toBeVisible();
  },
};

/** 1 coluna; navegação da conta rolável no topo. */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    await expect(await form(within(canvasElement))).toBeVisible();
  },
};

export const Loading: Story = {
  parameters: { mockScenario: 'slow' },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('Carregando perfil…', {}, { timeout: 5000 }),
    ).toBeInTheDocument();
  },
};
