/**
 * SPEC-19 — teclado e formulários (§9.11): compra completa só com teclado,
 * foco preso e devolvido em cada diálogo/gaveta e formulários vazios levando
 * o foco ao primeiro erro (mensagens ligadas ao campo).
 */
import type { Locator, Page } from '@playwright/test';
import { loginViaApi } from '../fixtures/auth';
import { anaAtCheckout } from '../fixtures/checkout';
import { expect, test } from '../fixtures/test';
import { CheckoutPage, OrderPage } from '../pages';

/** Tab (ou Shift+Tab) até o alvo receber o foco, como uma pessoa no teclado. */
async function tabTo(page: Page, target: Locator, { back = false, max = 120 } = {}) {
  for (let step = 0; step < max; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement).catch(() => false))
      return;
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
  }
  throw new Error(`Foco não chegou em ${target.toString()} com ${max} tabs`);
}

/** Tab e Shift+Tab não saem do diálogo. */
async function expectTrapped(page: Page, dialog: Locator, presses = 14) {
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let step = 0; step < presses; step += 1) {
      await page.keyboard.press(key);
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(
        true,
      );
    }
  }
}

const focused = (locator: Locator) => expect(locator).toBeFocused();

test.describe('teclado', () => {
  test('compra completa só com teclado: catálogo → detalhe → carrinho → pagamento → recibo @desktop', async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto('/');
    await loginViaApi(page, 'ana');
    await page.goto('/');

    const card = page.getByRole('link', { name: /^Emerald Ape #042/ }).first();
    await tabTo(page, card);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/nft\/emerald-ape-042/);

    const edition = page.getByRole('radio', { name: /^1\/50/ }).filter({ visible: true });
    // Grupo de edições: Tab entra no item marcado; setas movem o foco; Espaço escolhe.
    await tabTo(page, page.getByRole('radio', { checked: true }).filter({ visible: true }).first());
    for (let step = 0; step < 4; step += 1) {
      if (await edition.evaluate((element) => element === document.activeElement)) break;
      await page.keyboard.press('ArrowRight');
    }
    await focused(edition);
    await page.keyboard.press('Space');
    await expect(edition).toBeChecked();
    const add = page
      .getByRole('button', { name: 'Adicionar ao carrinho' })
      .filter({ visible: true });
    await tabTo(page, add);
    await page.keyboard.press('Enter');
    const cartLink = page
      .getByRole('link', { name: /^Carrinho, 1 item/ })
      .filter({ visible: true });
    await expect(cartLink).toBeVisible();
    await tabTo(page, cartLink, { back: true });
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/carrinho');

    const finish = page
      .getByRole('link', { name: 'Conectar e finalizar' })
      .filter({ visible: true });
    await tabTo(page, finish);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/checkout/pagamento');

    const checkout = new CheckoutPage(page);
    const connect = page.getByRole('button', { name: 'Conectar carteira' });
    await tabTo(page, connect);
    await page.keyboard.press('Space');
    await expect(page.getByText('Principal conectada na rede Ethereum.')).toBeVisible();
    await tabTo(page, checkout.reviewButton());
    await page.keyboard.press('Enter');
    const review = checkout.review();
    await expect(review.getByText(/^Cotação válida por/)).toBeVisible();
    await expectTrapped(page, review);
    await tabTo(page, checkout.confirmButton());
    await page.keyboard.press('Enter');

    const order = new OrderPage(page);
    await expect(order.pending()).toBeVisible();
    await page.clock.fastForward('00:04');
    const receipt = await order.expectConfirmed();
    const receiptDialog = page.getByRole('dialog', { name: /confirmado$/ });
    await expectTrapped(page, receiptDialog);

    // "Ver no Etherscan" → transação simulada (no próprio diálogo do recibo) → Esc volta ao botão.
    const etherscan = receipt.getByRole('button', { name: 'Ver no Etherscan' });
    await tabTo(page, etherscan);
    await page.keyboard.press('Enter');
    const tx = page.getByRole('dialog', { name: 'Transação simulada' });
    await expect(tx).toBeVisible();
    // O foco entra no diálogo (foco inicial) antes de a pessoa apertar Esc.
    await expect
      .poll(() => tx.evaluate((element) => element.contains(document.activeElement)))
      .toBe(true);
    await page.keyboard.press('Escape');
    await expect(tx).toBeHidden();
    await focused(etherscan);

    // Fechar o recibo leva ao início.
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL('/');
  });

  test('diálogos: foco inicial, preso, Esc fecha e volta ao gatilho @desktop', async ({ page }) => {
    // Zoom da galeria.
    await page.goto('/nft/emerald-ape-042');
    const zoom = page.getByRole('button', { name: 'Ampliar imagem' });
    await zoom.focus();
    await page.keyboard.press('Enter');
    const gallery = page.getByRole('dialog');
    await expect(gallery).toBeVisible();
    expect(await gallery.evaluate((element) => element.contains(document.activeElement))).toBe(
      true,
    );
    await expectTrapped(page, gallery, 6);
    await page.keyboard.press('Escape');
    await expect(gallery).toBeHidden();
    await focused(zoom);

    // Revisão do pedido.
    const checkout = await anaAtCheckout(page);
    await checkout.connect();
    await checkout.reviewButton().focus();
    await page.keyboard.press('Enter');
    await expect(checkout.review().getByText(/^Cotação válida por/)).toBeVisible();
    await expectTrapped(page, checkout.review());
    await page.keyboard.press('Escape');
    await expect(checkout.review()).toBeHidden();
    await focused(checkout.reviewButton());

    // Confirmação de remoção (AlertDialog) nas carteiras.
    await page.goto('/carteiras');
    const actions = page.getByRole('button', { name: 'Ações da carteira Reserva' });
    await actions.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('menuitem', { name: 'Remover' }).focus();
    await page.keyboard.press('Enter');
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toBeVisible();
    await expectTrapped(page, confirm, 4);
    await page.keyboard.press('Escape');
    await expect(confirm).toBeHidden();
    await focused(actions);
  });

  test('filtros em gaveta (mobile): preso e Esc volta ao botão @mobile', async ({ page }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: /^Filtros/ }).first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    const sheet = page.getByRole('dialog', { name: 'Filtros' });
    await expect(sheet).toBeVisible();
    await expectTrapped(page, sheet, 8);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await focused(trigger);
  });

  test('revisão na gaveta (mobile): presa e Esc volta ao botão @mobile', async ({ page }) => {
    const checkout = await anaAtCheckout(page);
    await checkout.connect();
    await checkout.reviewButton().focus();
    await page.keyboard.press('Enter');
    await expect(checkout.review().getByText(/^Cotação válida por/)).toBeVisible();
    await expectTrapped(page, checkout.review(), 8);
    await page.keyboard.press('Escape');
    await expect(checkout.review()).toBeHidden();
    await focused(checkout.reviewButton());
  });
});

test.describe('formulários vazios: foco no primeiro erro e mensagem ligada ao campo', () => {
  const expectFirstError = async (field: Locator, message: string | RegExp) => {
    await focused(field);
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAccessibleDescription(message);
  };

  test('cadastro', async ({ page }) => {
    await page.goto('/cadastro');
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Criar conta', exact: true }).click();
    await expectFirstError(dialog.getByLabel(/^Nome de usuário/), /ao menos 3 caracteres/);
  });

  test('perfil', async ({ page }) => {
    await page.goto('/');
    await loginViaApi(page, 'ana');
    await page.goto('/perfil');
    const form = page.getByRole('form', { name: 'Perfil do colecionador' });
    const name = form.getByLabel(/^Nome de exibição/);
    await expect(name).toHaveValue('Ana Lima');
    await name.clear();
    await form.getByLabel(/^E-mail/).clear();
    await form.getByRole('button', { name: 'Salvar' }).click();
    await expectFirstError(name, /ao menos 2 caracteres/);
    await expect(form.getByLabel(/^E-mail/)).toHaveAccessibleDescription(
      'Informe um e-mail válido',
    );
  });

  test('carteira (bruno, sem carteira)', async ({ page }) => {
    await page.goto('/');
    await loginViaApi(page, 'bruno');
    await page.goto('/carteiras');
    const primary = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { level: 2, name: 'Carteira principal' }) });
    await primary.getByRole('button', { name: 'Salvar carteira' }).click();
    await expectFirstError(primary.getByLabel(/^Apelido/), /ao menos 2 caracteres/);
  });

  test('pagamento', async ({ page }) => {
    const checkout = await anaAtCheckout(page);
    await checkout.openCollectorForm();
    await checkout.field('Nome de exibição').clear();
    await checkout.field('Nome de usuário').clear();
    await checkout.reviewButton().click();
    await expectFirstError(checkout.field('Nome de exibição'), /ao menos 2 caracteres/);
    await expect(checkout.field('Nome de usuário')).toHaveAccessibleDescription(
      /ao menos 3 caracteres/,
    );
  });
});

// Login com teclado (abas e Esc devolvendo o foco): `03-sessao.spec.ts`.
