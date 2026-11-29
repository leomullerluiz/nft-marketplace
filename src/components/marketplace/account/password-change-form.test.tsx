import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ChangePasswordInput } from '@/contracts';
import { PasswordChangeForm } from './password-change-form';
import type { AccountSubmitResult } from './types';
import { expectNoA11yViolations } from '@/test/a11y';

type Submit = (values: ChangePasswordInput) => Promise<AccountSubmitResult>;
const field = (name: string) =>
  screen.getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });

function setup(impl: Submit = async () => ({ ok: true })) {
  const onSubmit = vi.fn<Submit>(impl);
  render(<PasswordChangeForm onSubmit={onSubmit} />);
  return { onSubmit, user: userEvent.setup() };
}

async function fill(user: ReturnType<typeof userEvent.setup>, confirm = 'Nova@2026x') {
  await user.type(field('Senha atual'), 'Kurio@2026');
  await user.type(field('Nova senha'), 'Nova@2026x');
  await user.type(field('Confirmar nova senha'), confirm);
}

describe('PasswordChangeForm', () => {
  it('confirmação diferente', async () => {
    const { user, onSubmit } = setup();
    await fill(user, 'Outra@2026x');
    await user.click(screen.getByRole('button', { name: 'Alterar senha' }));
    expect(field('Confirmar nova senha')).toHaveAccessibleDescription('As senhas não conferem');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('requisitos da nova senha anunciados em texto', async () => {
    const { user } = setup();
    await user.type(field('Nova senha'), 'abc1');
    expect(screen.getByText('Ao menos um número')).toHaveTextContent('(atendido)');
    expect(screen.getByText('Ao menos um símbolo')).toHaveTextContent('(pendente)');
  });

  it('erro da API vai para o campo certo, com foco', async () => {
    const { user } = setup(async () => ({
      ok: false,
      fieldErrors: { currentPassword: 'A senha atual está incorreta' },
    }));
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Alterar senha' }));
    await waitFor(() => expect(field('Senha atual')).toHaveFocus());
    expect(field('Senha atual')).toHaveAccessibleDescription('A senha atual está incorreta');
  });

  it('sucesso envia só senha atual e nova, e limpa os campos', async () => {
    const { user, onSubmit } = setup();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Alterar senha' }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        currentPassword: 'Kurio@2026',
        newPassword: 'Nova@2026x',
      }),
    );
    await waitFor(() => expect(field('Senha atual')).toHaveValue(''));
    expect(field('Nova senha')).toHaveValue('');
    expect(field('Confirmar nova senha')).toHaveValue('');
  });
});

describe('PasswordChangeForm: acessibilidade', () => {
  it('sem violações do axe, vazio e com erros', async () => {
    const { container } = render(<PasswordChangeForm onSubmit={vi.fn()} />);
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));
    await waitFor(() => expect(container.querySelector('[aria-invalid="true"]')).not.toBeNull());
    await expectNoA11yViolations(container);
  });
});
