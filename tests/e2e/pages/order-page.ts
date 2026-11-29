import { expect, type Locator } from '@playwright/test';
import { AppPage } from './app-page';

/** Estado do pedido / recibo (SPEC-18). */
export class OrderPage extends AppPage {
  goto(orderId: string) {
    return this.page.goto(`/pedidos/${encodeURIComponent(orderId)}`);
  }

  pending(): Locator {
    return this.page.getByRole('article', { name: /^Aguardando confirmação na rede/ });
  }

  /** Recibo confirmado (no diálogo do desktop ou na página do mobile). */
  confirmed(): Locator {
    return this.page.getByRole('article', { name: 'Seus NFTs agora estão na sua carteira' });
  }

  rejected(): Locator {
    return this.page.getByRole('article', { name: 'Pagamento recusado' });
  }

  async expectConfirmed(): Promise<Locator> {
    const receipt = this.confirmed();
    await expect(receipt).toBeVisible({ timeout: 10_000 });
    return receipt;
  }
}
