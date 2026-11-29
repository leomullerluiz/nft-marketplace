import { expect, type Locator } from '@playwright/test';
import { AppPage } from './app-page';

/** Carrinho: linhas (tabela no desktop, cards no mobile), cupom e resumo da cotação. */
export class CartPage extends AppPage {
  goto() {
    return this.page.goto('/carrinho');
  }

  async checkout(): Promise<void> {
    await this.page.getByRole('link', { name: 'Conectar e finalizar' }).click();
  }

  /** Linhas do carrinho com o nome (tabela ou card). */
  lines(name: string): Locator {
    return this.page.locator('main tbody tr, main article').filter({ hasText: name });
  }

  async expectLines(count: number): Promise<void> {
    await expect(this.page.locator('main tbody tr, main li > article')).toHaveCount(count);
  }

  /** Resumo (lateral no desktop; rodapé fixo no mobile). */
  summary(): Locator {
    return this.page
      .getByRole('region', { name: /^(Resumo da carteira|Resumo do pedido)$/ })
      .filter({ visible: true });
  }

  /** No mobile, expande o resumo para ver os valores e o cupom. */
  async openSummary(): Promise<void> {
    const toggle = this.summary().getByRole('button', { name: /Ver detalhes e cupom/ });
    if (await toggle.isVisible()) await toggle.click();
  }

  async expectTotal(value: string): Promise<void> {
    await expect(
      this.summary()
        .locator('dt', { hasText: /^Total$/ })
        .locator('xpath=following-sibling::dd')
        // Parte visível ("1.206 ETH"); a falada ("1,206 ETH") fica para leitores de tela.
        .locator('[aria-hidden="true"]'),
    ).toHaveText(value);
  }

  async discount(): Promise<string> {
    return (
      (await this.summary()
        .locator('dt', { hasText: 'Desconto do lançamento' })
        .locator('xpath=following-sibling::dd')
        .locator('[aria-hidden="true"]')
        .textContent()) ?? ''
    );
  }

  async applyCoupon(code: string): Promise<void> {
    await this.openSummary();
    const field = this.summary().getByRole('textbox', { name: 'Código promocional' });
    await field.fill(code);
    await field.press('Enter');
  }

  couponField(): Locator {
    return this.summary().getByRole('textbox', { name: 'Código promocional' });
  }
}
