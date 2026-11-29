import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { HomePage } from './home-page';

/** Início no app real (rotas, URL, sessão) contra a API simulada. */
const meta = {
  title: 'Pages/Home',
  component: HomePage,
  parameters: { layout: 'fullscreen', appRoutes: true, route: '/' },
  globals: { viewport: { value: 'desktop1440' } },
} satisfies Meta<typeof HomePage>;

export default meta;
type Story = StoryObj<typeof meta>;

const results = (canvas: ReturnType<typeof within>) =>
  canvas.findByRole('list', { name: 'Resultados do catálogo' }, { timeout: 5000 });

/** Filtro combinado pela barra lateral: a grade reage e o chip aparece. */
export const Desktop: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await results(canvas);
    await expect(canvas.getByText('Mostrando 1–9 de 60')).toBeVisible();
    await userEvent.click(canvas.getByRole('checkbox', { name: /^Polygon/ }));
    const chips = await canvas.findByRole('list', { name: 'Filtros ativos' });
    await expect(within(chips).getByText('Polygon')).toBeVisible();
  },
};

/** Busca + filtros no topo, hero mobile, grade em 2 colunas e filtros no painel inferior. */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await results(canvas);
    const trigger = canvas.getByRole('button', { name: 'Filtros' });
    await userEvent.click(trigger);
    const sheet = await screen.findByRole('dialog', { name: 'Filtros' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(sheet).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** Rede lenta: skeletons com as mesmas dimensões e `aria-busy`. */
export const SlowNetwork: Story = {
  parameters: { mockScenario: 'slow' },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText('Carregando NFTs…')).toBeInTheDocument();
  },
};

export const Empty: Story = {
  parameters: { mockScenario: 'empty' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText('Nenhum NFT encontrado para esses filtros', {}, { timeout: 5000 }),
    ).toBeVisible();
  },
};

export const ServerError: Story = {
  parameters: { mockScenario: 'server-error' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText('Não foi possível carregar os NFTs', {}, { timeout: 8000 }),
    ).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  },
};
