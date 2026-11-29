import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AccountSubmitResult } from './types';
import type { WalletFormOutput } from './account-schemas';
import { WalletForm } from './wallet-form';
import { expectNoA11yViolations } from '@/test/a11y';

type Submit = (values: WalletFormOutput) => Promise<AccountSubmitResult>;
const field = (name: string) =>
  screen.getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });

function setup(impl: Submit = async () => ({ ok: true })) {
  const onSubmit = vi.fn<Submit>(impl);
  render(<WalletForm onSubmit={onSubmit} />);
  return { onSubmit, user: userEvent.setup() };
}

describe('WalletForm', () => {
  it('endereço inválido: erro no campo, sem enviar', async () => {
    const { user, onSubmit } = setup();
    await user.type(field('Apelido'), 'Minha');
    await user.type(field('Endereço da carteira'), '0x123');
    await user.click(screen.getByRole('button', { name: 'Salvar carteira' }));
    await waitFor(() => expect(field('Endereço da carteira')).toHaveFocus());
    expect(field('Endereço da carteira')).toHaveAccessibleDescription(
      'Informe um endereço 0x com 40 caracteres hexadecimais',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('válido: envia com ENS nulo quando vazio', async () => {
    const { user, onSubmit } = setup();
    await user.type(field('Apelido'), 'Minha');
    await user.type(field('Endereço da carteira'), `0x${'1'.repeat(40)}`);
    await user.click(screen.getByRole('button', { name: 'Salvar carteira' }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        label: 'Minha',
        provider: 'metamask',
        network: 'ethereum',
        address: `0x${'1'.repeat(40)}`,
        ensName: null,
      }),
    );
  });

  it('erro de campo da API vai para o campo', async () => {
    const { user } = setup(async () => ({
      ok: false,
      fieldErrors: { address: 'Endereço em uso' },
    }));
    await user.type(field('Apelido'), 'Minha');
    await user.type(field('Endereço da carteira'), `0x${'1'.repeat(40)}`);
    await user.click(screen.getByRole('button', { name: 'Salvar carteira' }));
    await waitFor(() =>
      expect(field('Endereço da carteira')).toHaveAccessibleDescription('Endereço em uso'),
    );
  });

  it('colar preenche o endereço', async () => {
    const { user } = setup();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { readText: vi.fn(async () => `  0x${'a'.repeat(40)} `) },
    });
    await user.click(screen.getByRole('button', { name: 'Colar endereço' }));
    await waitFor(() => expect(field('Endereço da carteira')).toHaveValue(`0x${'a'.repeat(40)}`));
  });
});

describe('WalletForm: acessibilidade', () => {
  it('sem violações do axe, vazio e com erros', async () => {
    const { container } = render(<WalletForm onSubmit={vi.fn()} />);
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar carteira' }));
    await waitFor(() => expect(container.querySelector('[aria-invalid="true"]')).not.toBeNull());
    await expectNoA11yViolations(container);
  });
});
