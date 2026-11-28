import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { LoginForm } from './login-form';
import { PasswordInput } from './password-input';
import type { AuthSubmitResult } from './types';

const password = () => screen.getByLabelText(/^Senha\*?$/, { selector: 'input' });
const email = () => screen.getByRole('textbox', { name: 'E-mail' });

describe('LoginForm', () => {
  it('credencial inválida: alerta no topo, focado', async () => {
    const onSubmit = vi.fn(async (): Promise<AuthSubmitResult> => ({
      ok: false,
      message: 'E-mail ou senha incorretos',
    }));
    const user = userEvent.setup();
    render(<LoginForm onSubmit={onSubmit} />);
    await user.type(email(), 'ANA@kurio.dev ');
    await user.type(password(), 'errada');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('E-mail ou senha incorretos');
    expect(alert).toHaveFocus();
    // E-mail normalizado pelo contrato.
    expect(onSubmit).toHaveBeenCalledWith({ email: 'ana@kurio.dev', password: 'errada' });
  });

  it('campos obrigatórios com mensagem e foco no primeiro inválido', async () => {
    const user = userEvent.setup();
    render(<LoginForm onSubmit={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(email()).toHaveFocus());
    expect(password()).toHaveAccessibleDescription('Informe a senha');
  });

  it('erro por campo vindo da API vai para o campo', async () => {
    const user = userEvent.setup();
    render(
      <LoginForm
        onSubmit={async () => ({ ok: false, fieldErrors: { password: 'Senha muito longa' } })}
      />,
    );
    await user.type(email(), 'ana@kurio.dev');
    await user.type(password(), 'x');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(password()).toHaveFocus());
    expect(password()).toHaveAccessibleDescription('Senha muito longa');
  });

  it('"Esqueceu a senha?" é anunciado como indisponível e não faz nada', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm onSubmit={onSubmit} />);
    const forgot = screen.getByRole('button', { name: 'Esqueceu a senha?' });
    expect(forgot).toHaveAttribute('aria-disabled', 'true');
    expect(forgot).toHaveAccessibleDescription('Indisponível nesta demonstração');
    await user.click(forgot);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('autocomplete corretos e sem violações', async () => {
    const { container } = render(<LoginForm onSubmit={vi.fn()} />);
    expect(email()).toHaveAttribute('autocomplete', 'email');
    expect(password()).toHaveAttribute('autocomplete', 'current-password');
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('PasswordInput', () => {
  it('mostra e oculta a senha (aria-pressed)', async () => {
    const user = userEvent.setup();
    render(
      <label>
        Senha
        <PasswordInput defaultValue="Kurio@2026" />
      </label>,
    );
    const input = screen.getByLabelText(/Senha/, { selector: 'input' });
    const toggle = screen.getByRole('button', { name: 'Mostrar senha' });
    expect(input).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });
});
