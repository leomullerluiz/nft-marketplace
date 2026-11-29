import { expect, type Locator } from '@playwright/test';
import { AppPage } from './app-page';

/** Detalhe do NFT: edição, quantidade, adicionar e comprar. */
export class NftDetailPage extends AppPage {
  goto(nftId: string, edition?: string) {
    return this.page.goto(`/nft/${nftId}${edition ? `?edicao=${edition}` : ''}`);
  }

  edition(label: string): Locator {
    return this.page.getByRole('radio', {
      name: new RegExp(`^${label.replace('/', '\\/')}( Esgotada)?$`),
    });
  }

  async selectEdition(label: string): Promise<void> {
    await this.edition(label).click();
    await expect(this.edition(label)).toHaveAttribute('aria-checked', 'true');
  }

  quantity(): Locator {
    return this.page.getByRole('spinbutton', { name: 'Quantidade' });
  }

  increase(): Locator {
    return this.page.getByRole('button', { name: 'Aumentar' });
  }

  /** "Comprar" (desktop) ou "Comprar NFT" (barra fixa do mobile). */
  buyButton(): Locator {
    return this.page.getByRole('button', { name: /^Comprar( NFT)?$/ });
  }

  addToCartButton(): Locator {
    return this.page.getByRole('button', { name: 'Adicionar ao carrinho' });
  }

  soldOutAlert(): Locator {
    return this.page.getByRole('alert').filter({ hasText: 'esgotada' });
  }
}
