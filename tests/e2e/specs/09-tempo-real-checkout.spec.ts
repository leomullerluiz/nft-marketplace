/**
 * SPEC-17 — pagamento (§9.9): revalidação da revisão com tempo real,
 * esgotado, expiração da cotação, carteira recusada e validação do formulário.
 */
import type { Page } from '@playwright/test';
import { loginViaApi } from '../fixtures/auth';
import { addUserCartItem } from '../fixtures/cart';
import { expect, test } from '../fixtures/test';
import { CheckoutPage } from '../pages';

const NFT = 'emerald-ape-042';

/** Ana logada, com 1 unidade da edição 1/50 no carrinho, na tela de pagamento. */
async function anaAtCheckout(page: Page): Promise<CheckoutPage> {
  await page.goto('/');
  const auth = await loginViaApi(page, 'ana');
  await addUserCartItem(page, auth.session.token, { nftId: NFT, editionId: '1-50', quantity: 1 });
  const checkout = new CheckoutPage(page);
  await checkout.goto();
  await expect(checkout.wallets()).toBeVisible();
  return checkout;
}

test.describe('pagamento', () => {
  test('preço muda na revisão: bloqueia, atualiza com antes/depois e só confirma após aceitar @desktop', async ({
    page,
    mocks,
  }) => {
    const checkout = await anaAtCheckout(page);
    await checkout.connect();
    const review = await checkout.openReview();
    await expect(checkout.confirmButton()).toBeEnabled();

    await mocks.updateNft(NFT, { price: '1.31' });
    // Banner global (atrás do diálogo) e bloqueio na revisão.
    await expect(page.locator('section[aria-label="Atualizações em tempo real"]')).toContainText(
      'O preço de Emerald Ape #042 mudou de 1.19 para 1.31 ETH.',
    );
    await expect(review.getByText('Os valores mudaram. Atualize a revisão.').first()).toBeVisible();
    await expect(checkout.confirmButton()).toBeDisabled();

    await review.getByRole('button', { name: 'Atualizar valores' }).click();
    const changes = review.getByRole('list', { name: 'Mudanças nos valores' });
    await expect(changes).toContainText('O preço de Emerald Ape #042 (edição 1/50) subiu.');
    await expect(changes).toContainText('1.19 ETH');
    await expect(changes).toContainText('1.31 ETH');
    await expect(checkout.confirmButton()).toBeDisabled();
    await expect(checkout.confirmButton()).toHaveAccessibleDescription(
      'Aceite os novos valores para confirmar.',
    );

    await review.getByRole('button', { name: 'Aceitar novos valores' }).click();
    await expect(checkout.confirmButton()).toBeEnabled();
    await checkout.confirmButton().click();
    await expect(page).toHaveURL(/\/pedidos\/order-/);
  });

  test.describe('edição esgota na revisão', () => {
    test.use({ scenario: 'sold-out-checkout' });

    test('bloqueio com "Voltar ao carrinho" @desktop', async ({ page }) => {
      const checkout = await anaAtCheckout(page);
      await checkout.connect();
      await checkout.reviewButton().click();
      const review = checkout.review();
      await expect(review.getByRole('list', { name: 'Mudanças nos valores' })).toContainText(
        'A edição 1/50 de Emerald Ape #042 esgotou.',
      );
      await expect(checkout.confirmButton()).toHaveCount(0);
      await review.getByRole('button', { name: 'Voltar ao carrinho' }).click();
      await expect(page).toHaveURL(/\/carrinho$/);
    });
  });

  test('cotação expira (relógio +2 min): bloqueia até atualizar @desktop', async ({ page }) => {
    await page.clock.install();
    const checkout = await anaAtCheckout(page);
    await checkout.connect();
    const review = await checkout.openReview();
    await page.clock.fastForward('02:01');
    await expect(review.getByText('Cotação expirada')).toBeVisible();
    await expect(checkout.confirmButton()).toBeDisabled();
    await expect(checkout.confirmButton()).toHaveAccessibleDescription(
      'A cotação expirou. Atualize os valores.',
    );
    await review.getByRole('button', { name: 'Atualizar valores' }).click();
    await expect(review.getByText(/^Cotação válida por/)).toBeVisible();
    await expect(checkout.confirmButton()).toBeEnabled();
  });

  test.describe('carteira recusa', () => {
    test.use({ scenario: 'wallet-refused' });

    test('"Conexão recusada" e tentar de novo; sem conexão a revisão não abre @desktop', async ({
      page,
      mocks,
    }) => {
      const checkout = await anaAtCheckout(page);
      await page.getByRole('button', { name: 'Conectar carteira' }).click();
      await expect(page.getByText('Conexão recusada pela carteira.')).toBeVisible();
      await checkout.reviewButton().click();
      await expect(page.getByText('Conecte a carteira para revisar o pedido.')).toBeVisible();
      await expect(checkout.review()).toHaveCount(0);

      await mocks.setScenario('default');
      await checkout.connect();
      await page.getByRole('button', { name: 'Desconectar' }).click();
      await expect(page.getByText('Principal não está conectada na rede Ethereum.')).toBeVisible();
      await checkout.reviewButton().click();
      await expect(checkout.review()).toHaveCount(0);
    });
  });

  test('obrigatórios vazios: erros ligados aos campos e foco no primeiro @desktop', async ({
    page,
  }) => {
    const checkout = await anaAtCheckout(page);
    await expect(checkout.field('Nome de exibição')).toHaveValue('Ana Lima');
    await checkout.field('Nome de exibição').clear();
    await checkout.field('E-mail').clear();
    await checkout.reviewButton().click();
    await expect(checkout.field('Nome de exibição')).toBeFocused();
    await expect(checkout.field('Nome de exibição')).toHaveAttribute('aria-invalid', 'true');
    await expect(checkout.field('Nome de exibição')).toHaveAccessibleDescription(
      /ao menos 2 caracteres/,
    );
    await expect(checkout.field('E-mail')).toHaveAccessibleDescription('Informe um e-mail válido');
  });

  test('mobile: revisão completa na gaveta @mobile', async ({ page }) => {
    const checkout = await anaAtCheckout(page);
    await checkout.connect();
    const review = await checkout.openReview();
    await expect(review.getByRole('list', { name: 'Itens do pedido' })).toContainText(
      'Emerald Ape #042',
    );
    await expect(review.getByText('Principal · MetaMask')).toBeVisible();
    await checkout.confirmButton().click();
    await expect(page).toHaveURL(/\/pedidos\/order-/);
  });
});
