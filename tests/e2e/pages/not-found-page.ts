import { AppPage } from './app-page';

/** 404 global e por recurso. */
export class NotFoundPage extends AppPage {
  goto(path: string) {
    return this.page.goto(path);
  }

  async backToHome(): Promise<void> {
    await this.page.getByRole('link', { name: 'Voltar ao início' }).click();
  }
}
