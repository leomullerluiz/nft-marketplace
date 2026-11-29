import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { FavoritesPage } from './favorites-page';

/** `/favoritos` no app real, com login de verdade na API simulada. */
const meta = {
  title: 'Pages/Favorites',
  component: FavoritesPage,
  parameters: { layout: 'fullscreen', appRoutes: true, route: '/favoritos', loginAs: 'ana' },
  globals: { viewport: { value: 'desktop1440' } },
} satisfies Meta<typeof FavoritesPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const list = (canvas: ReturnType<typeof within>) =>
  canvas.findByRole('list', { name: 'NFTs favoritados' }, { timeout: 5000 });

export const Desktop: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(within(await list(canvas)).getAllByRole('article').length).toBeGreaterThan(0);
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    await list(within(canvasElement));
  },
};

export const Empty: Story = {
  parameters: { loginAs: 'bruno' },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(
        'Você ainda não favoritou nenhum NFT',
        {},
        { timeout: 5000 },
      ),
    ).toBeVisible();
  },
};

/** Cenário `favorites-fail`: remover volta ao estado anterior (rollback) e avisa. */
export const MutationFailure: Story = {
  parameters: { mockScenario: 'favorites-fail' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const favorites = await list(canvas);
    const button = within(favorites).getAllByRole('button', {
      name: /^Remover .* dos favoritos$/,
    })[0]!;
    const name = button.getAttribute('aria-label')!;
    await userEvent.click(button);
    await waitFor(() =>
      expect(within(favorites).getByRole('button', { name })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
  },
};
