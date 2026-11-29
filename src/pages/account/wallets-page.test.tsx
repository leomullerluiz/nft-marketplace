import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { listWallets } from '@/mocks/db/repositories/wallets';
import { renderApp } from '@/test/app';
import { loginAs } from '@/test/mock-auth';

const ADDRESS = `0x${'b'.repeat(40)}`;

const section = (name: string) =>
  screen.getByRole('heading', { level: 2, name }).closest('section')!;
const field = (scope: HTMLElement, name: string) =>
  within(scope).getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });

describe('WalletsPage', () => {
  it('bruno: endereço inválido → erro; corrige → salva; secundária igual à principal e remoção', async () => {
    const { user } = await renderApp('/carteiras', { initialAuth: await loginAs('bruno') });
    await screen.findByRole('heading', { level: 2, name: 'Carteira principal' });
    expect(screen.getByText(/necessária para comprar/)).toBeInTheDocument();
    const same = screen.getByRole('checkbox', { name: 'Igual à carteira principal' });
    expect(same).toBeDisabled();

    const primary = section('Carteira principal');
    await user.type(field(primary, 'Apelido'), 'Minha');
    await user.type(field(primary, 'Endereço da carteira'), '0x123');
    await user.click(within(primary).getByRole('button', { name: 'Salvar carteira' }));
    await waitFor(() => expect(field(primary, 'Endereço da carteira')).toHaveFocus());

    await user.clear(field(primary, 'Endereço da carteira'));
    await user.type(field(primary, 'Endereço da carteira'), ADDRESS);
    await user.click(within(primary).getByRole('button', { name: 'Salvar carteira' }));
    await waitFor(() => expect(listWallets('u-bruno').primary?.address).toBe(ADDRESS));
    await waitFor(() => expect(same).toBeEnabled());

    await user.click(same);
    const card = await screen.findByRole('article', { name: /Minha, MetaMask/ });
    expect(within(card).getByText(/Igual à carteira principal/)).toBeInTheDocument();

    await user.click(within(card).getByRole('button', { name: 'Ações da carteira Minha' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Remover' }));
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Remover carteira secundária?',
    });
    await user.click(within(confirm).getByRole('button', { name: 'Remover' }));
    expect(
      await screen.findByText('Você ainda não adicionou uma carteira secundária.'),
    ).toBeInTheDocument();
    expect(listWallets('u-bruno').secondary).toBeNull();
  });

  it('ana: secundária no card, editar abre o formulário com os dados', async () => {
    const { user } = await renderApp('/carteiras', { initialAuth: await loginAs('ana') });
    const card = await screen.findByRole('article', { name: /Reserva, Coinbase Wallet/ });
    await user.click(within(card).getByRole('button', { name: 'Ações da carteira Reserva' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Editar' }));
    const secondary = section('Carteira secundária');
    expect(field(secondary, 'Apelido')).toHaveValue('Reserva');
    expect(
      within(secondary).getByRole('button', { name: 'Salvar carteira secundária' }),
    ).toBeInTheDocument();
  });

  it('sem violações de acessibilidade', async () => {
    const { container } = await renderApp('/carteiras', { initialAuth: await loginAs('ana') });
    await screen.findByRole('article', { name: /Reserva/ });
    expect(await axe(container)).toHaveNoViolations();
  });
});
