import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { SignUpForm } from './sign-up-form';
import type { RegisterInput } from '@/contracts';
import type { AuthSubmitResult } from './types';

type Submit = (values: RegisterInput) => Promise<AuthSubmitResult>;

function setup(impl: Submit = async () => ({ ok: true })) {
  const onSubmit = vi.fn<Submit>(impl);
  const utils = render(<SignUpForm onSubmit={onSubmit} />);
  return { ...utils, onSubmit, user: userEvent.setup() };
}

/** O rótulo tem o asterisco visual de obrigatório ("Senha*"). */
const field = (name: string) =>
  screen.getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });

async function fillValid(user: ReturnType<typeof userEvent.setup>, email = 'nova@kurio.dev') {
  await user.type(field('Nome de usuário'), 'nova_conta');
  await user.type(field('E-mail'), email);
  await user.type(field('Senha'), 'Senha@123');
  await user.type(field('Confirmar senha'), 'Senha@123');
}

describe('SignUpForm', () => {
  it('envio vazio: mensagens por campo ligadas por aria-describedby e foco no primeiro', async () => {
    const { user, onSubmit } = setup();
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    const username = field('Nome de usuário');
    await waitFor(() => expect(username).toHaveFocus());
    expect(username).toHaveAttribute('aria-invalid', 'true');
    expect(username).toHaveAccessibleDescription(
      expect.stringContaining('O nome de usuário precisa ter ao menos 3 caracteres'),
    );
    expect(field('E-mail')).toHaveAccessibleDescription('Informe um e-mail válido');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('valida no envio (não ao sair do campo) e depois revalida a cada tecla', async () => {
    const { user } = setup();
    await user.type(field('Nome de usuário'), 'Ana Maiúscula');
    await user.tab();
    // Sair do campo não mostra erro: a mensagem empurrava o botão e o clique se perdia.
    expect(field('Nome de usuário')).not.toHaveAttribute('aria-invalid', 'true');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(field('Nome de usuário')).toHaveAccessibleDescription(
      expect.stringContaining('Use apenas letras minúsculas, números e _'),
    );
    await user.clear(field('Nome de usuário'));
    await user.type(field('Nome de usuário'), 'ana_ok');
    expect(field('Nome de usuário')).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('senhas diferentes', async () => {
    const { user, onSubmit } = setup();
    await user.type(field('Nome de usuário'), 'nova_conta');
    await user.type(field('E-mail'), 'nova@kurio.dev');
    await user.type(field('Senha'), 'Senha@123');
    await user.type(field('Confirmar senha'), 'Senha@124');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(field('Confirmar senha')).toHaveAccessibleDescription('As senhas não conferem');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('mostra os requisitos da senha em texto, atualizados ao digitar', async () => {
    const { user } = setup();
    expect(screen.getByText('Ao menos um símbolo')).toHaveTextContent('(pendente)');
    await user.type(field('Senha'), 'a1!');
    expect(screen.getByText('Ao menos um símbolo')).toHaveTextContent('(atendido)');
    expect(screen.getByText('Ao menos 8 caracteres')).toHaveTextContent('(pendente)');
  });

  it('envia o corpo da API, sem a confirmação de senha', async () => {
    const { user, onSubmit } = setup();
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        username: 'nova_conta',
        email: 'nova@kurio.dev',
        password: 'Senha@123',
      }),
    );
  });

  it('EMAIL_TAKEN da API aparece no campo e recebe o foco', async () => {
    const { user } = setup(async () => ({
      ok: false,
      message: 'Este e-mail já está cadastrado',
      fieldErrors: { email: 'Este e-mail já está cadastrado' },
    }));
    await fillValid(user, 'ana@kurio.dev');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    const email = field('E-mail');
    await waitFor(() => expect(email).toHaveFocus());
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription('Este e-mail já está cadastrado');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('erro sem campo vira alerta no topo, focado', async () => {
    const { user } = setup(async () => ({ ok: false, message: 'Sem conexão com o servidor.' }));
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Sem conexão com o servidor.');
    expect(alert).toHaveFocus();
  });

  it('botão desabilitado durante o envio (sem duplo envio)', async () => {
    let resolve: (value: AuthSubmitResult) => void = () => {};
    const { user, onSubmit } = setup(() => new Promise<AuthSubmitResult>((r) => (resolve = r)));
    await fillValid(user);
    const button = screen.getByRole('button', { name: 'Criar conta' });
    await user.click(button);
    await waitFor(() => expect(button).toBeDisabled());
    expect(button).toHaveAttribute('aria-busy', 'true');
    await user.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    resolve({ ok: true });
    await waitFor(() => expect(button).toBeEnabled());
  });

  it('autocomplete corretos', () => {
    setup();
    expect(field('Nome de usuário')).toHaveAttribute('autocomplete', 'username');
    expect(field('E-mail')).toHaveAttribute('autocomplete', 'email');
    expect(field('Senha')).toHaveAttribute('autocomplete', 'new-password');
    expect(field('Confirmar senha')).toHaveAttribute('autocomplete', 'new-password');
  });

  it('sem violações de acessibilidade, inclusive com erros', async () => {
    const { user, container } = setup();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await axe(container)).toHaveNoViolations();
  });
});
