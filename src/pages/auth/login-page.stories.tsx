import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { fillCart } from '../../../.storybook/helpers/cart';
import { AuthDialogContainer } from './auth-dialog-container';

/**
 * `/entrar` no app real (rotas, guards, sessão) contra a API simulada: a
 * Início fica ao fundo e o diálogo mostra o formulário. Conta de teste:
 * ana@kurio.dev / Kurio@2026.
 */
const meta = {
  title: 'Pages/Login',
  component: AuthDialogContainer,
  args: { tab: 'entrar', mode: 'route' },
  parameters: {
    layout: 'fullscreen',
    appRoutes: true,
    route: '/entrar?redirect=%2Fcheckout%2Fpagamento',
    docs: { story: { inline: false, height: '760px' } },
  },
  globals: { viewport: { value: 'desktop1440' } },
} satisfies Meta<typeof AuthDialogContainer>;

export default meta;
type Story = StoryObj<typeof meta>;

async function signIn(password: string) {
  const dialog = await screen.findByRole('dialog', {}, { timeout: 4000 });
  await userEvent.type(within(dialog).getByRole('textbox', { name: 'E-mail' }), 'ana@kurio.dev');
  await userEvent.type(within(dialog).getByLabelText(/^Senha/, { selector: 'input' }), password);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Entrar' }));
  return dialog;
}

/** Login válido vindo do guard do checkout: volta para o pagamento, logado. */
export const Desktop: Story = {
  // Item de visitante: entra no carrinho de ana no login (o pagamento exige itens).
  beforeEach: async () => {
    await fillCart([{ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 }]);
  },
  play: async ({ canvasElement }) => {
    await signIn('Kurio@2026');
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('heading', { level: 1, name: 'Pagamento' }, { timeout: 4000 }),
    ).toBeVisible();
    await expect(
      await canvas.findByRole('button', { name: /Menu da conta de/ }, { timeout: 4000 }),
    ).toBeVisible();
  },
};

export const InvalidCredentials: Story = {
  play: async () => {
    const dialog = await signIn('errada');
    const alert = await within(dialog).findByRole('alert');
    await expect(alert).toHaveTextContent('E-mail ou senha incorretos');
    await waitFor(() => expect(alert).toHaveFocus());
  },
};

/** Sessão expirou numa rota privada: o guard traz para cá com o aviso. */
export const SessionExpired: Story = {
  parameters: { route: '/entrar?redirect=%2Fcarteiras&motivo=sessao-expirada' },
  play: async () => {
    const dialog = await screen.findByRole('dialog', {}, { timeout: 4000 });
    await expect(within(dialog).getByRole('alert')).toHaveTextContent('Sua sessão expirou');
  },
};

/** Tela cheia no mobile: voltar, wordmark e "Novo na Kurio? Crie uma conta". */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async () => {
    const dialog = await screen.findByRole('dialog', {}, { timeout: 4000 });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crie uma conta' }));
    await waitFor(() => expect(dialog).toHaveAccessibleName('Criar perfil de colecionador'));
  },
};
