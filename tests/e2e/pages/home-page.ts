import { AppPage } from './app-page';

/** Início: hero + catálogo (SPEC-10 amplia com filtros, abas e paginação). */
export class HomePage extends AppPage {
  goto(search = '') {
    return this.page.goto(`/${search}`);
  }

  async openNft(name: string): Promise<void> {
    await this.page
      .getByRole('link', { name: new RegExp(name) })
      .first()
      .click();
  }
}
