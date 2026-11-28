import { AppPage } from './app-page';

/** Carrinho (SPEC-13 amplia com linhas, quantidade, cupom e resumo). */
export class CartPage extends AppPage {
  goto() {
    return this.page.goto('/carrinho');
  }

  async checkout(): Promise<void> {
    await this.page.getByRole('link', { name: 'Conectar e finalizar' }).click();
  }
}
