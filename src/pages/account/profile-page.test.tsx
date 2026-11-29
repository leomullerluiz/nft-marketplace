import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { renderApp } from '@/test/app';
import { loginAs } from '@/test/mock-auth';

const input = (name: string) =>
  screen.getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });

async function openProfile() {
  const utils = await renderApp('/perfil', { initialAuth: await loginAs('ana') });
  await screen.findByRole('form', { name: 'Perfil do colecionador' });
  return utils;
}

describe('ProfilePage', () => {
  it('salvar o nome de exibição atualiza o header; "Salvar" só com alterações', async () => {
    const { user } = await openProfile();
    const save = screen.getByRole('button', { name: 'Salvar' });
    expect(save).toBeDisabled();
    expect(input('Nome ENS')).toHaveValue('ana.kurio');

    await user.clear(input('Nome de exibição'));
    await user.type(input('Nome de exibição'), 'Ana Souza');
    expect(save).toBeEnabled();
    await user.click(save);

    expect(
      await screen.findByRole('button', { name: 'Menu da conta de Ana Souza' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled());
  });

  it('nome de usuário de bruno: erro no campo com foco', async () => {
    const { user } = await openProfile();
    await user.clear(input('Nome de usuário'));
    await user.type(input('Nome de usuário'), 'bruno');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(input('Nome de usuário')).toHaveFocus());
    expect(input('Nome de usuário')).toHaveAccessibleDescription(
      expect.stringContaining('Este nome de usuário já está em uso'),
    );
  });

  it('sair com alterações não salvas pede confirmação', async () => {
    const { user, router } = await openProfile();
    await user.type(input('Apelido da carteira'), ' 2');
    const nav = screen.getByRole('navigation', { name: 'Minha conta' });
    await user.click(within(nav).getByRole('link', { name: 'Carteiras' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Sair sem salvar?' });
    await user.click(within(dialog).getByRole('button', { name: 'Continuar editando' }));
    expect(router.state.location.pathname).toBe('/perfil');
    expect(input('Apelido da carteira')).toHaveValue('Principal 2');

    await user.click(within(nav).getByRole('link', { name: 'Carteiras' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Sair sem salvar',
      }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/carteiras'));
  });

  it('"Sair" na barra da conta encerra a sessão', async () => {
    const { user, router } = await openProfile();
    const nav = screen.getByRole('navigation', { name: 'Minha conta' });
    await user.click(within(nav).getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('sem violações de acessibilidade', async () => {
    const { container } = await openProfile();
    expect(await axe(container)).toHaveNoViolations();
  });
});
