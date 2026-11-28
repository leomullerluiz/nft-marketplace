import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { AuthDialogContainer } from './auth-dialog-container';

/** `/cadastro` no app real contra a API simulada. */
const meta = {
  title: 'Pages/SignUp',
  component: AuthDialogContainer,
  args: { tab: 'cadastro', mode: 'route' },
  parameters: {
    layout: 'fullscreen',
    appRoutes: true,
    route: '/cadastro',
    docs: { story: { inline: false, height: '900px' } },
  },
  globals: { viewport: { value: 'desktop1440' } },
} satisfies Meta<typeof AuthDialogContainer>;

export default meta;
type Story = StoryObj<typeof meta>;

async function fill(email: string) {
  const dialog = await screen.findByRole('dialog', {}, { timeout: 4000 });
  const input = (name: string) =>
    within(dialog).getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });
  // Nome único: o banco simulado do Storybook persiste entre stories.
  const suffix = Date.now().toString(36).slice(-6);
  await userEvent.type(input('Nome de usuário'), `conta_${suffix}`);
  await userEvent.type(input('E-mail'), email.replace('{id}', suffix));
  await userEvent.type(input('Senha'), 'Senha@123');
  await userEvent.type(input('Confirmar senha'), 'Senha@123');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Criar conta' }));
  return { dialog, input };
}

/** Cadastro válido: entra na conta e volta para a Início. */
export const Desktop: Story = {
  play: async ({ canvasElement }) => {
    await fill('conta-{id}@kurio.dev');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), { timeout: 4000 });
    await expect(
      await within(canvasElement).findByRole(
        'button',
        { name: /Menu da conta de conta_/ },
        { timeout: 4000 },
      ),
    ).toBeVisible();
  },
};

/** Cenário `signup-conflict`: e-mail já cadastrado → erro no campo, com foco. */
export const EmailTaken: Story = {
  parameters: { mockScenario: 'signup-conflict' },
  play: async () => {
    const { input } = await fill('novo@kurio.dev');
    await waitFor(() => expect(input('E-mail')).toHaveFocus(), { timeout: 4000 });
    await expect(input('E-mail')).toHaveAccessibleDescription('Este e-mail já está cadastrado');
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async () => {
    const dialog = await screen.findByRole('dialog', {}, { timeout: 4000 });
    // Abas somem no mobile; voltar e "Já tem uma conta? Entre" aparecem.
    await expect(within(dialog).queryByRole('tablist')).toBeNull();
    await expect(within(dialog).getByRole('button', { name: 'Voltar' })).toBeInTheDocument();
    await expect(within(dialog).getByRole('button', { name: 'Entre' })).toBeInTheDocument();
  },
};
