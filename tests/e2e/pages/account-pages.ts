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

  form(): Locator {
    return this.page.getByRole('form', { name: 'Perfil do colecionador' });
  }

  passwordForm(): Locator {
    return this.page.getByRole('form', { name: 'Alterar senha' });
  }

  /** Campo pelo rótulo (o asterisco de obrigatório é só visual). */
  field(label: string, scope: Locator = this.page.locator('main')): Locator {
    return scope.getByLabel(new RegExp(`^${label}\\*?$`));
  }

  async save(): Promise<void> {
    await this.form().getByRole('button', { name: 'Salvar' }).click();
  }

  avatarInput(): Locator {
    return this.page.getByLabel('Alterar foto');
  }
}

/** Carteiras (SPEC-15). */
export class WalletsPage extends AccountPage {
  goto() {
    return this.page.goto('/carteiras');
  }

  section(name: 'Carteira principal' | 'Carteira secundária'): Locator {
    return this.page.locator('section').filter({
      has: this.page.getByRole('heading', { level: 2, name }),
    });
  }

  field(scope: Locator, label: string): Locator {
    return scope.getByLabel(new RegExp(`^${label}\\*?$`));
  }

  sameAsPrimary(): Locator {
    return this.page.getByRole('checkbox', { name: 'Igual à carteira principal' });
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
