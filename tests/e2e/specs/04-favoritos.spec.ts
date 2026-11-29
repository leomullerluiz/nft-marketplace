/**
 * SPEC-12 — favoritos (§9.4): otimista com rollback, persistência por
 * usuário, intenção do visitante aplicada após o login e isolamento entre contas.
 */
import { loginViaApi } from '../fixtures/auth';
import { USERS } from '../fixtures/users';
import { expect, test } from '../fixtures/test';
import { AuthPage, FavoritesPage, HomePage } from '../pages';

const SAGE = 'Sage Nomad #009';

test.describe('favoritos', () => {
  test('ana favorita no catálogo: muda na hora, persiste no refresh e aparece na lista', async ({
    page,
    mocks,
  }) => {
    const home = new HomePage(page);
    await home.goto();
    await loginViaApi(page, 'ana');
    await page.reload();
    await home.expectResults();

    const heart = home.favoriteButton(SAGE);
    await expect(heart).toHaveAttribute('aria-pressed', 'false');
    await heart.click();
    await expect(heart).toHaveAttribute('aria-pressed', 'true');
    // Confirmado no servidor antes do refresh.
    await expect
      .poll(async () => (await mocks.state()).favorites['u-ana'])
      .toContain('sage-nomad-009');

    await page.reload();
    await home.expectResults();
    await expect(home.favoriteButton(SAGE)).toHaveAttribute('aria-pressed', 'true');

    const favorites = new FavoritesPage(page);
    await favorites.goto();
    await expect(favorites.list().getByRole('link', { name: SAGE })).toBeVisible();
  });

  test.describe('com falha no servidor', () => {
    test.use({ scenario: 'favorites-fail' });

    test('o coração volta ao estado anterior; "Tentar novamente" aplica', async ({
      page,
      mocks,
    }) => {
      const home = new HomePage(page);
      await home.goto();
      await loginViaApi(page, 'ana');
      await page.reload();
      await home.expectResults();

      const heart = home.favoriteButton(SAGE);
      await heart.click();
      const toast = page
        .getByRole('listitem')
        .filter({ hasText: `Não foi possível atualizar os favoritos de ${SAGE}.` });
      await expect(toast).toBeVisible();
      await expect(heart).toHaveAttribute('aria-pressed', 'false');

      await mocks.setScenario('default');
      await toast.getByRole('button', { name: 'Tentar novamente' }).click();
      await expect(heart).toHaveAttribute('aria-pressed', 'true');
      await expect
        .poll(async () => (await mocks.state()).favorites['u-ana'])
        .toContain('sage-nomad-009');
    });
  });

  test('visitante: favoritar pede login e o favorito é aplicado na mesma tela', async ({
    page,
    mocks,
  }) => {
    const home = new HomePage(page);
    const auth = new AuthPage(page);
    await home.goto('?redes=polygon');
    await home.expectResults();
    await home.favoriteButton(SAGE).click();

    await expect(auth.dialog()).toBeVisible();
    await expect(page).toHaveURL(/auth=entrar/);
    await auth.login('ana');
    await auth.expectClosed();

    await expect(page).toHaveURL('/?redes=polygon');
    await expect(home.favoriteButton(SAGE)).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(async () => (await mocks.state()).favorites['u-ana'])
      .toContain('sage-nomad-009');
  });

  test('troca de usuário: favoritos de ana não aparecem para bruno', async ({ page }) => {
    const favorites = new FavoritesPage(page);
    await page.goto('/');
    await loginViaApi(page, 'ana');
    await favorites.goto();
    await expect(favorites.list().getByRole('link', { name: 'Emerald Ape #042' })).toBeVisible();

    // Sai (sessão local apagada, como o logout faz) e entra como bruno pela tela.
    await page.evaluate(() => localStorage.removeItem('kurio:session'));
    await page.goto('/entrar?redirect=%2Ffavoritos');
    await new AuthPage(page).login('bruno');
    await expect(page).toHaveURL('/favoritos');
    await expect(favorites.emptyState()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Emerald Ape #042' })).toHaveCount(0);
    await expect(page.getByText(USERS.ana.displayName)).toHaveCount(0);
  });
});
