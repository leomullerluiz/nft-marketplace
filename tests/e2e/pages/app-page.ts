import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Base dos page objects: o que toda tela tem (título, header, barra inferior).
 * Page objects representam telas e expõem ações de negócio, não componentes.
 */
export abstract class AppPage {
  constructor(protected readonly page: Page) {}

  /** `<h1>` do conteúdo principal. */
  heading(): Locator {
    return this.page.locator('#conteudo').getByRole('heading', { level: 1 });
  }

  /** Pelo nome acessível (a Início tem um título visual diferente no mobile). */
  async expectHeading(name: string | RegExp): Promise<void> {
    await expect(this.heading()).toHaveAccessibleName(name);
  }

  header(): Locator {
    return this.page.getByRole('banner');
  }

  mainNav(): Locator {
    return this.page.getByRole('navigation', { name: 'Principal' });
  }

  bottomNav(): Locator {
    return this.page.getByRole('navigation', { name: 'Navegação inferior' });
  }

  /** Link do carrinho com contador ("Carrinho, 3 itens"), no header ou na barra inferior. */
  cartLink(): Locator {
    return this.page
      .getByRole('link', { name: /^Carrinho, / })
      .filter({ visible: true })
      .first();
  }

  /** Coração de um NFT (no card, no painel ou na barra do mobile). */
  favoriteButton(nftName: string): Locator {
    return this.page
      .getByRole('button', {
        name: new RegExp(`^(Favoritar|Remover) ${nftName.replace('#', '\\#')}( dos favoritos)?$`),
      })
      .filter({ visible: true })
      .first();
  }

  /** Menu da conta no header (logado, desktop/tablet). */
  accountMenu(name?: string): Locator {
    return this.header().getByRole('button', {
      name: name ? `Menu da conta de ${name}` : /^Menu da conta de /,
    });
  }

  /** Sair pelo menu da conta. */
  async signOut(): Promise<void> {
    await this.accountMenu().click();
    await this.page.getByRole('menuitem', { name: 'Sair' }).click();
  }

  /** Busca do header (desktop ≥ 1024px). */
  async search(term: string): Promise<void> {
    const box = this.header().getByRole('searchbox', { name: 'Buscar NFTs' });
    await box.fill(term);
    await box.press('Enter');
  }
}
