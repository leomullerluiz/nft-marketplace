import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import type { RouterSession } from '@/app/router-context';
import { AppShell } from './app-shell';

const ANA: RouterSession = {
  status: 'authenticated',
  user: {
    id: 'u-ana',
    username: 'ana',
    displayName: 'Ana Lima',
    email: 'ana@kurio.dev',
    avatarUrl: null,
  },
};

/**
 * App real (rotas, guards, layout) com a API simulada. As telas ainda são
 * provisórias; o objetivo é exercitar a navegação entre elas.
 */
const meta = {
  title: 'Pages/Navegação',
  component: AppShell,
  parameters: { layout: 'fullscreen', appRoutes: true, route: '/' },
  globals: { viewport: { value: 'desktop1440' } },
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

const h1 = (canvas: ReturnType<typeof within>, name: string) =>
  canvas.findByRole('heading', { level: 1, name }, { timeout: 4000 });

/** Início (destaque) → detalhe → Comprar → carrinho → pagamento (protegido) → login com `redirect`. */
export const FluxoDeCompraVisitante: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await h1(canvas, 'Seja dono do futuro da arte digital');

    // NFT em destaque, ao lado dos filtros (desktop).
    await userEvent.click(
      (await canvas.findAllByRole('link', { name: 'Neon Vessel #552' }, { timeout: 4000 }))[0]!,
    );
    const detail = await h1(canvas, 'Neon Vessel #552');
    await waitFor(() => expect(detail).toHaveFocus());
    const nav = canvas.getByRole('navigation', { name: 'Principal' });
    await expect(within(nav).getByRole('link', { name: 'Mercado' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // Comprar: adiciona a edição escolhida e vai ao carrinho.
    await userEvent.click(canvas.getByRole('button', { name: 'Comprar' }));
    await h1(canvas, 'Carrinho de NFTs');

    await userEvent.click(canvas.getByRole('link', { name: 'Conectar e finalizar' }));
    // Guard: login (diálogo sobre a Início) guardando o destino.
    const dialog = await screen.findByRole('dialog', {}, { timeout: 4000 });
    await expect(dialog).toHaveAccessibleName('Entrar');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'E-mail' }), 'ana@kurio.dev');
    await userEvent.type(
      within(dialog).getByLabelText(/^Senha/, { selector: 'input' }),
      'Kurio@2026',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Entrar' }));
    await h1(canvas, 'Pagamento');
  },
};

/** Logado: menu da conta leva às telas de conta (sem rodapé, seção ativa). */
export const AreaDaConta: Story = {
  parameters: { session: ANA },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await h1(canvas, 'Seja dono do futuro da arte digital');
    await userEvent.click(canvas.getByRole('button', { name: 'Menu da conta de Ana Lima' }));
    await userEvent.click(
      await within(document.body).findByRole('menuitem', { name: 'Carteiras' }),
    );
    await h1(canvas, 'Carteiras');
    const account = canvas.getByRole('navigation', { name: 'Minha conta' });
    await expect(within(account).getByRole('link', { name: 'Carteiras' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(canvas.queryByRole('contentinfo')).toBeNull();

    await userEvent.click(within(account).getByRole('link', { name: 'Lista de interesse' }));
    await h1(canvas, 'Lista de interesse');
  },
};

/** Mobile: barra inferior na Início; telas internas com barra superior. */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await h1(canvas, 'Seja dono do futuro da arte digital');
    const bottom = canvas.getByRole('navigation', { name: 'Navegação inferior' });
    await userEvent.click(within(bottom).getByRole('link', { name: 'Carrinho, vazio' }));
    await h1(canvas, 'Carrinho de NFTs');
    await expect(canvas.queryByRole('navigation', { name: 'Navegação inferior' })).toBeNull();
    // Voltar do histórico (botão): volta para a Início.
    await userEvent.click(canvas.getByRole('button', { name: 'Voltar' }));
    await h1(canvas, 'Seja dono do futuro da arte digital');
  },
};
