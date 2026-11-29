import { expect, type Locator } from '@playwright/test';
import { AppPage } from './app-page';

/** Pagamento com carteira: dados do colecionador, carteira e rede, revisão e confirmação. */
export class CheckoutPage extends AppPage {
  goto() {
    return this.page.goto('/checkout/pagamento');
  }

  wallets(): Locator {
    return this.page.getByRole('radiogroup', { name: 'Carteira e rede' });
  }

  async connect(walletLabel = 'Principal', network = 'Ethereum'): Promise<void> {
    await this.page.getByRole('button', { name: /^(Conectar carteira|Tentar novamente)$/ }).click();
    await expect(this.page.getByText(`${walletLabel} conectada na rede ${network}.`)).toBeVisible();
  }

  reviewButton(): Locator {
    return this.page.getByRole('button', { name: 'Revisar pedido' });
  }

  /** Diálogo (desktop) ou gaveta (mobile) da revisão. */
  review(): Locator {
    return this.page.getByRole('dialog', { name: 'Revisar pedido' });
  }

  async openReview(): Promise<Locator> {
    await this.reviewButton().click();
    const review = this.review();
    await expect(review.getByText(/^Cotação válida por/)).toBeVisible();
    return review;
  }

  confirmButton(): Locator {
    return this.review().getByRole('button', { name: 'Confirmar compra' });
  }

  /** No mobile, o formulário fica recolhido em "Dados do colecionador". */
  async openCollectorForm(): Promise<void> {
    const toggle = this.page.getByRole('button', { name: /Dados do colecionador/ });
    const form = this.page.getByRole('form', { name: 'Perfil do colecionador' });
    await expect(form.or(toggle).first()).toBeVisible();
    if ((await toggle.isVisible()) && (await toggle.getAttribute('aria-expanded')) === 'false') {
      await toggle.click();
    }
    await expect(form).toBeVisible();
  }

  field(label: string): Locator {
    return this.page.getByLabel(new RegExp(`^${label}\\*?$`));
  }
}
