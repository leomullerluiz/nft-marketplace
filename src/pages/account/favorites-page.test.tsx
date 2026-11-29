import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { listFavorites } from '@/mocks/db/repositories/favorites';
import { FIXTURE_PASSWORD, loginAs } from '@/test/mock-auth';
import { renderApp } from '@/test/app';

const title = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name });

describe('FavoritesPage', () => {
  it('lista os favoritos de ana e remove direto do card (otimista)', async () => {
    const { user } = await renderApp('/favoritos', { initialAuth: await loginAs('ana') });
    await title('Lista de interesse');
    const list = await screen.findByRole('list', { name: 'NFTs favoritados' });
    expect(within(list).getByRole('link', { name: 'Emerald Ape #042' })).toBeInTheDocument();
    expect(screen.getByText('2 NFTs favoritados')).toBeInTheDocument();

    await user.click(
      within(list).getByRole('button', { name: 'Remover Emerald Ape #042 dos favoritos' }),
    );
    expect(within(list).queryByRole('link', { name: 'Emerald Ape #042' })).not.toBeInTheDocument();
    await waitFor(() => expect(listFavorites('u-ana').nftIds).not.toContain('emerald-ape-042'));
  });

  it('bruno sem favoritos: vazio com "Explorar catálogo"', async () => {
    const { container } = await renderApp('/favoritos', { initialAuth: await loginAs('bruno') });
    expect(await screen.findByText('Você ainda não favoritou nenhum NFT')).toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Explorar catálogo' }),
    ).toHaveAttribute('href', '/#catalogo');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('visitante: favoritar pede login e o favorito é aplicado ao entrar', async () => {
    const { router, user } = await renderApp('/nft/sage-nomad-009');
    await title('Sage Nomad #009');
    await user.click(screen.getByRole('button', { name: 'Favoritar Sage Nomad #009' }));

    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox', { name: 'E-mail' }), 'ana@kurio.dev');
    await user.type(
      within(dialog).getByLabelText(/^Senha\*?$/, { selector: 'input' }),
      FIXTURE_PASSWORD,
    );
    await user.click(within(dialog).getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(router.state.location.href).toBe('/nft/sage-nomad-009'));
    await waitFor(() => expect(listFavorites('u-ana').nftIds).toContain('sage-nomad-009'));
    expect(
      await screen.findByRole('button', { name: 'Remover Sage Nomad #009 dos favoritos' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });
});
