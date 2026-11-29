import type { Locator } from '@playwright/test';
import { AppPage } from './app-page';

/** Base da área de conta: navegação própria e sem rodapé. */
abstract class AccountPage extends AppPage {
  accountNav(): Locator {
    return this.page.getByRole('navigation', { name: 'Minha conta' });
  }
}

/** Perfil do colecionador (SPEC-14). */
export class ProfilePage extends AccountPage {
  goto() {
    return this.page.goto('/perfil');
  }
}

/** Carteiras (SPEC-15). */
export class WalletsPage extends AccountPage {
  goto() {
    return this.page.goto('/carteiras');
  }
}

/** Lista de interesse (SPEC-12). */
export class FavoritesPage extends AccountPage {
  goto() {
    return this.page.goto('/favoritos');
  }

  list(): Locator {
    return this.page.getByRole('list', { name: 'NFTs favoritados' });
  }

  emptyState(): Locator {
    return this.page.getByText('Você ainda não favoritou nenhum NFT');
  }
}
