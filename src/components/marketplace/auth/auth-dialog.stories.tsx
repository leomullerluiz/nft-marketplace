import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';
import { AuthDialog, type AuthDialogProps, type AuthTab } from './auth-dialog';
import type { AuthSubmitResult } from './types';

const ok = async (): Promise<AuthSubmitResult> => ({ ok: true });

/** Guarda a aba e a abertura, como a URL faz no app. */
function StatefulAuthDialog(props: AuthDialogProps) {
  const [tab, setTab] = useState<AuthTab>(props.tab);
  const [open, setOpen] = useState(props.open);
  return (
    <>
      <button type="button" className="underline" onClick={() => setOpen(true)}>
        Abrir de novo
      </button>
      <AuthDialog
        {...props}
        open={open}
        tab={tab}
        onTabChange={(next) => {
          setTab(next);
          props.onTabChange(next);
        }}
        onClose={() => {
          setOpen(false);
          props.onClose();
        }}
      />
    </>
  );
}

const meta = {
  title: 'Marketplace/Auth/AuthDialog',
  component: AuthDialog,
  render: (args) => <StatefulAuthDialog {...args} />,
  parameters: {
    docs: {
      description: {
        component:
          'Login/Cadastro: modal com abas no desktop/tablet, tela cheia no mobile (< 768px). Foco preso e devolvido a quem abriu. Login social e "Esqueceu a senha?" ficam indisponíveis, sem simular sucesso.',
      },
      story: { inline: false, height: '720px' },
    },
  },
  globals: { viewport: { value: 'desktop1440' } },
  args: {
    open: true,
    tab: 'entrar',
    sessionExpired: false,
    onTabChange: fn(),
    onClose: fn(),
    login: { onSubmit: fn(ok) },
    signUp: { onSubmit: fn(ok) },
  },
} satisfies Meta<typeof AuthDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

const dialog = () => screen.findByRole('dialog');

export const SignIn: Story = {
  play: async ({ args }) => {
    const modal = await dialog();
    await expect(modal).toHaveAccessibleName('Entrar');
    await userEvent.type(within(modal).getByRole('textbox', { name: 'E-mail' }), 'ana@kurio.dev');
    await userEvent.type(
      within(modal).getByLabelText(/^Senha/, { selector: 'input' }),
      'Kurio@2026',
    );
    await userEvent.click(within(modal).getByRole('button', { name: 'Entrar' }));
    await waitFor(() =>
      expect(args.login.onSubmit).toHaveBeenCalledWith({
        email: 'ana@kurio.dev',
        password: 'Kurio@2026',
      }),
    );
  },
};

export const SignUp: Story = {
  args: { tab: 'cadastro' },
  play: async () => {
    const modal = await dialog();
    await expect(modal).toHaveAccessibleName('Criar perfil de colecionador');
    await expect(within(modal).getByRole('tab', { name: 'Criar conta' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  },
};

/** `INVALID_CREDENTIALS`: alerta no topo do formulário, com foco. */
export const InvalidCredentials: Story = {
  args: {
    login: {
      onSubmit: fn(async () => ({ ok: false as const, message: 'E-mail ou senha incorretos' })),
    },
  },
  play: async () => {
    const modal = await dialog();
    await userEvent.type(within(modal).getByRole('textbox', { name: 'E-mail' }), 'ana@kurio.dev');
    await userEvent.type(within(modal).getByLabelText(/^Senha/, { selector: 'input' }), 'errada');
    await userEvent.click(within(modal).getByRole('button', { name: 'Entrar' }));
    const alert = await within(modal).findByRole('alert');
    await expect(alert).toHaveTextContent('E-mail ou senha incorretos');
    await waitFor(() => expect(alert).toHaveFocus());
  },
};

/** `EMAIL_TAKEN`: erro no campo e foco nele. */
export const EmailTaken: Story = {
  args: {
    tab: 'cadastro',
    signUp: {
      onSubmit: fn(async () => ({
        ok: false as const,
        fieldErrors: { email: 'Este e-mail já está cadastrado' },
      })),
    },
  },
  play: async () => {
    const modal = await dialog();
    const input = (name: string) =>
      within(modal).getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });
    await userEvent.type(input('Nome de usuário'), 'nova_conta');
    await userEvent.type(input('E-mail'), 'ana@kurio.dev');
    await userEvent.type(input('Senha'), 'Senha@123');
    await userEvent.type(input('Confirmar senha'), 'Senha@123');
    await userEvent.click(within(modal).getByRole('button', { name: 'Criar conta' }));
    await waitFor(() => expect(input('E-mail')).toHaveFocus());
    await expect(input('E-mail')).toHaveAccessibleDescription('Este e-mail já está cadastrado');
  },
};

/** Envio em andamento: botão com spinner, desabilitado (sem duplo envio). */
export const Submitting: Story = {
  args: { login: { onSubmit: fn(ok), pending: true } },
  play: async () => {
    const button = within(await dialog()).getByRole('button', { name: 'Entrar' });
    await expect(button).toBeDisabled();
    await expect(button).toHaveAttribute('aria-busy', 'true');
  },
};

export const SessionExpiredNotice: Story = {
  args: { sessionExpired: true },
  play: async () => {
    await expect(within(await dialog()).getByRole('alert')).toHaveTextContent(
      'Sua sessão expirou. Entre novamente para continuar de onde parou.',
    );
  },
};

/** Tela cheia: voltar, wordmark e links no lugar das abas. */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ args }) => {
    const modal = await dialog();
    await expect(within(modal).queryByRole('tablist')).toBeNull();
    await userEvent.click(within(modal).getByRole('button', { name: 'Crie uma conta' }));
    await expect(args.onTabChange).toHaveBeenCalledWith('cadastro');
    await expect(modal).toHaveAccessibleName('Criar perfil de colecionador');
    await userEvent.click(within(modal).getByRole('button', { name: 'Voltar' }));
    await expect(args.onClose).toHaveBeenCalled();
  },
};

/** Teclado: Esc fecha e o foco volta ao botão que abriu. */
export const KeyboardFocusReturn: Story = {
  args: { open: false },
  play: async ({ canvasElement }) => {
    const opener = within(canvasElement).getByRole('button', { name: 'Abrir de novo' });
    await userEvent.click(opener);
    await dialog();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(opener).toHaveFocus());
  },
};
