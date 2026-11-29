/**
 * SPEC-20 — regressão visual recomendada: login (diálogo), recibo confirmado,
 * perfil, carteiras e 404.
 */
import { loginViaApi } from '../fixtures/auth';
import { anaPlacesOrder } from '../fixtures/checkout';
import { expect, test } from '../fixtures/test';
import { OrderPage } from '../pages';
import { expectScreen, freezeClock } from './stable';

test.beforeEach(async ({ page }) => {
  await freezeClock(page);
});

test('login (diálogo) @visual', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectScreen(page, 'login.png', { fullPage: false });
});

test('recibo confirmado @visual', async ({ page }) => {
  await anaPlacesOrder(page);
  await page.clock.fastForward('00:04');
  await new OrderPage(page).expectConfirmed();
  await expectScreen(page, 'recibo.png', { fullPage: false });
});

test('perfil @visual', async ({ page }) => {
  await page.goto('/');
  await loginViaApi(page, 'ana');
  await page.goto('/perfil');
  await expect(page.getByRole('form', { name: 'Perfil do colecionador' })).toBeVisible();
  await expectScreen(page, 'perfil.png');
});

test('carteiras @visual', async ({ page }) => {
  await page.goto('/');
  await loginViaApi(page, 'ana');
  await page.goto('/carteiras');
  await expect(page.getByRole('heading', { level: 2, name: 'Carteira secundária' })).toBeVisible();
  await expectScreen(page, 'carteiras.png');
});

test('404 @visual', async ({ page }) => {
  await page.goto('/rota-que-nao-existe');
  await expect(page.locator('#conteudo').getByRole('heading', { level: 1 })).toHaveText(
    'Página não encontrada',
  );
  await expectScreen(page, '404.png');
});
