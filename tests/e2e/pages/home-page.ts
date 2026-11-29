import { expect, type Locator } from '@playwright/test';
import { AppPage } from './app-page';

export interface CardInfo {
  name: string;
  /** "Coleção · Rede". */
  meta: string;
  /** Preço atual em ETH. */
  price: number;
}

/** Início: hero + catálogo (busca, filtros, abas, ordem, paginação). */
export class HomePage extends AppPage {
  goto(search = '') {
    return this.page.goto(`/${search}`);
  }

  async openNft(name: string): Promise<void> {
    await this.results().getByRole('link', { name, exact: true }).click();
  }

  results(): Locator {
    return this.page.getByRole('list', { name: 'Resultados do catálogo' });
  }

  async expectResults(): Promise<void> {
    await expect(this.results()).toBeVisible({ timeout: 10_000 });
  }

  /** Nome, coleção/rede e preço de cada card visível. */
  async cards(): Promise<CardInfo[]> {
    await this.expectResults();
    // Espera a troca de resultado terminar (grade anterior fica com aria-busy).
    await expect(this.page.locator('#catalogo [aria-busy="true"]')).toHaveCount(0);
    return this.results()
      .locator(':scope > li article')
      .evaluateAll((articles) =>
        articles.map((article) => {
          const name = article.querySelector('a')?.textContent ?? '';
          const meta = article.querySelector('h3 + p')?.textContent ?? '';
          const price = article.querySelector('.text-accent-foreground')?.textContent ?? '';
          return { name, meta, price: Number(price.replace(/[^\d.]/g, '')) };
        }),
      );
  }

  /** Busca do header (≥ 1024px) ou o campo do catálogo (mobile/tablet). */
  override async search(term: string): Promise<void> {
    const header = this.header().getByRole('searchbox', { name: 'Buscar NFTs' });
    const box = (await header.isVisible())
      ? header
      : this.page.getByRole('searchbox', { name: 'Buscar NFTs e coleções' });
    await box.fill(term);
    await box.press('Enter');
  }

  filtersTrigger(): Locator {
    return this.page.getByRole('button', { name: /^Filtros( \(\d+\))?$/ });
  }

  /** Barra lateral (desktop) ou o painel de filtros (abre se preciso). */
  async filters(): Promise<Locator> {
    const sidebar = this.page.getByRole('complementary', { name: 'Filtros do catálogo' });
    if (await sidebar.isVisible()) return sidebar;
    const dialog = this.page.getByRole('dialog', { name: 'Filtros' });
    if (!(await dialog.isVisible())) await this.filtersTrigger().click();
    await expect(dialog).toBeVisible();
    return dialog;
  }

  async closeFilters(): Promise<void> {
    const dialog = this.page.getByRole('dialog', { name: 'Filtros' });
    if (await dialog.isVisible()) {
      await dialog.getByRole('button', { name: /^Ver / }).click();
      await expect(dialog).toBeHidden();
    }
  }

  async toggleFilter(name: RegExp): Promise<void> {
    await (await this.filters()).getByRole('checkbox', { name }).click();
  }

  async applyPrice(min: string, max: string): Promise<void> {
    const panel = await this.filters();
    await panel.getByLabel('Mínimo (ETH)').fill(min);
    await panel.getByLabel('Máximo (ETH)').fill(max);
    await panel.getByRole('button', { name: 'Aplicar' }).click();
  }

  async sortBy(label: string): Promise<void> {
    await this.page.getByRole('combobox', { name: 'Ordenar por' }).click();
    await this.page.getByRole('option', { name: label }).click();
  }

  async goToPage(direction: 'next' | 'previous'): Promise<void> {
    await this.page
      .getByRole('button', { name: direction === 'next' ? 'Próxima página' : 'Página anterior' })
      .click();
  }

  /** Último anúncio para leitores de tela ("12 NFTs encontrados"). */
  announcement(): Locator {
    return this.page.locator('[aria-live="polite"]').filter({ hasText: /encontrad/ });
  }
}
