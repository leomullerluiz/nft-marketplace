/**
 * SPEC-13 — carrinho e cotação (§9.5): inclusão, limite, remoção com
 * desfazer, cupons, refresh, carrinho do visitante preservado ao entrar.
 */
import type { Page } from '@playwright/test';
import { addGuestCartItem } from '../fixtures/cart';
import { expect, test } from '../fixtures/test';
import { AuthPage, CartPage, HomePage, NftDetailPage } from '../pages';

const EMERALD = 'Emerald Ape #042';

/** Adiciona uma edição pelo detalhe (como o usuário faz). */
async function addFromDetail(page: Page, edition: string, editionLabel: string) {
  const detail = new NftDetailPage(page);
  await detail.goto('emerald-ape-042', edition);
  await detail.expectHeading(EMERALD);
  await expect(detail.edition(editionLabel)).toHaveAttribute('aria-checked', 'true');
  await detail.addToCartButton().filter({ visible: true }).click();
  await expect(page.getByText('Adicionado ao carrinho').first()).toBeVisible();
}

test.describe('carrinho', () => {
  test('2 edições: contador "2 itens" e total igual ao da cotação', async ({ page }) => {
    await addFromDetail(page, '1-50', '1/50');
    await addFromDetail(page, '1-10', '1/10');

    const home = new HomePage(page);
    await home.goto();
    await expect(home.cartLink()).toHaveAccessibleName('Carrinho, 2 itens');

    const cart = new CartPage(page);
    await cart.goto();
    await cart.expectLines(2);
    await cart.openSummary();
    // 1.19 + 1.19 + 0.016 (taxa Ethereum) = 2.396, exatamente como a API devolve.
    await cart.expectTotal('2.396 ETH');
  });

  test('quantidade até o limite; remover e "Desfazer" restaura', async ({ page }) => {
    await page.goto('/');
    await addGuestCartItem(page, { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
    const cart = new CartPage(page);
    await cart.goto();
    const line = cart.lines(EMERALD);
    await line.getByRole('button', { name: 'Aumentar' }).click();
    await line.getByRole('button', { name: 'Aumentar' }).click();
    await expect(line.getByRole('spinbutton')).toHaveValue('3');
    await expect(line.getByRole('button', { name: 'Aumentar' })).toBeDisabled();

    await line.getByRole('button', { name: `Remover ${EMERALD}` }).click();
    await cart.expectLines(0);
    await expect(page.getByText('Seu carrinho está vazio')).toBeVisible();
    await page.getByRole('button', { name: 'Desfazer' }).click();
    await cart.expectLines(1);
    await expect(cart.lines(EMERALD).getByRole('spinbutton')).toHaveValue('3');
  });

  test('cupons: válido, expirado, inválido e remover; refresh mantém itens e cupom', async ({
    page,
  }) => {
    await page.goto('/');
    await addGuestCartItem(page, { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    const cart = new CartPage(page);
    await cart.goto();
    await cart.expectLines(1);

    await cart.applyCoupon('EXPIRADO');
    await expect(cart.couponField()).toHaveAccessibleDescription('Este código expirou.');
    await expect(cart.couponField()).toBeFocused();
    await cart.applyCoupon('XYZ');
    await expect(cart.couponField()).toHaveAccessibleDescription('Código promocional inválido.');

    await cart.applyCoupon('KURIO10');
    await expect(
      cart.summary().getByRole('button', { name: 'Remover cupom KURIO10' }),
    ).toBeVisible();
    // 10% de 2.38 = 0.238 → 2.38 − 0.238 + 0.016.
    await cart.expectTotal('2.158 ETH');
    await expect.poll(() => cart.discount()).toBe('− 0.238 ETH');

    await page.reload();
    await cart.expectLines(1);
    await cart.openSummary();
    await expect(
      cart.summary().getByRole('button', { name: 'Remover cupom KURIO10' }),
    ).toBeVisible();
    await cart.expectTotal('2.158 ETH');

    await cart.summary().getByRole('button', { name: 'Remover cupom KURIO10' }).click();
    await cart.expectTotal('2.396 ETH');
    await expect.poll(() => cart.discount()).toBe('0 ETH');
  });

  test('visitante adiciona, entra como bruno: itens do visitante + o item de bruno', async ({
    page,
  }) => {
    await page.goto('/');
    await addGuestCartItem(page, { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
    await page.goto('/entrar?redirect=%2Fcarrinho');
    await new AuthPage(page).login('bruno');
    await expect(page).toHaveURL('/carrinho');

    const cart = new CartPage(page);
    await cart.expectLines(2);
    await expect(cart.lines(EMERALD)).toHaveCount(1);
    await expect(cart.lines('Ivory Baron #088')).toHaveCount(1);
  });

  test('mobile: resumo fixo no rodapé, expandir e aplicar cupom @mobile', async ({ page }) => {
    await page.goto('/');
    await addGuestCartItem(page, { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
    const cart = new CartPage(page);
    await cart.goto();
    const summary = cart.summary();
    await expect(summary.getByRole('link', { name: 'Conectar e finalizar' })).toBeInViewport();
    const toggle = summary.getByRole('button', { name: /Ver detalhes e cupom/ });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(summary.getByRole('button', { name: /Ocultar detalhes/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await cart.applyCoupon('KURIO10');
    await expect(summary.getByRole('button', { name: 'Remover cupom KURIO10' })).toBeVisible();
  });
});
