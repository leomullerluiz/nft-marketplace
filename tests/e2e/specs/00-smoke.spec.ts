import { expect, test } from '../fixtures/test';
import { HomePage, NotFoundPage } from '../pages';

test.describe('smoke', () => {
  test('abre a Início com o título do hero', async ({ page }) => {
    const home = new HomePage(page);
    await home.goto();
    await home.expectHeading('Seja dono do futuro da arte digital');
    await expect(page).toHaveTitle('Kurio — Marketplace de NFTs');
  });

  test('rota inexistente mostra o 404 com volta ao início', async ({ page }) => {
    const notFound = new NotFoundPage(page);
    await notFound.goto('/rota-que-nao-existe');
    await notFound.expectHeading('Página não encontrada');
    await notFound.backToHome();
    await expect(page).toHaveURL('/');
    await notFound.expectHeading('Seja dono do futuro da arte digital');
  });
});
