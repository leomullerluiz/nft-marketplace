import { AppPage } from './app-page';

/** Login e cadastro (SPEC-09 amplia com formulários e diálogo `?auth=`). */
export class AuthPage extends AppPage {
  gotoLogin(redirect?: string) {
    return this.page.goto(`/entrar${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`);
  }

  gotoSignUp(redirect?: string) {
    return this.page.goto(
      `/cadastro${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`,
    );
  }

  /** Destino guardado para depois do login (`?redirect=`). */
  redirectTarget(): string | null {
    return new URL(this.page.url()).searchParams.get('redirect');
  }
}
