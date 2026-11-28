import { expect, type Locator } from '@playwright/test';
import { USERS, type UserKey } from '../fixtures/users';
import { AppPage } from './app-page';

export interface SignUpData {
  username: string;
  email: string;
  password: string;
  confirmPassword?: string;
}

/**
 * Login e cadastro: diálogo sobre a tela (desktop/tablet) ou tela cheia
 * (mobile). Abre por `/entrar`, `/cadastro`, guard ou "Entrar" do header.
 */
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

  dialog(): Locator {
    return this.page.getByRole('dialog');
  }

  /** Campo pelo rótulo (o asterisco de obrigatório é só visual). */
  field(label: string): Locator {
    return this.dialog().getByLabel(new RegExp(`^${label}\\*?$`));
  }

  /** "Entrar" do header (desktop/tablet): abre o diálogo sobre a tela atual. */
  async openFromHeader(): Promise<void> {
    await this.header().getByRole('link', { name: 'Entrar' }).click();
    await expect(this.dialog()).toBeVisible();
  }

  async tab(name: 'Entrar' | 'Criar conta'): Promise<void> {
    await this.dialog().getByRole('tab', { name }).click();
  }

  async fillLogin(email: string, password: string): Promise<void> {
    await expect(this.dialog()).toBeVisible();
    await this.field('E-mail').fill(email);
    await this.field('Senha').fill(password);
    await this.dialog().getByRole('button', { name: 'Entrar', exact: true }).click();
  }

  login(user: UserKey): Promise<void> {
    return this.fillLogin(USERS[user].email, USERS[user].password);
  }

  async signUp(data: SignUpData): Promise<void> {
    await expect(this.dialog()).toBeVisible();
    await this.field('Nome de usuário').fill(data.username);
    await this.field('E-mail').fill(data.email);
    await this.field('Senha').fill(data.password);
    await this.field('Confirmar senha').fill(data.confirmPassword ?? data.password);
    await this.dialog().getByRole('button', { name: 'Criar conta', exact: true }).click();
  }

  /** Alerta no topo do formulário (erro de credencial ou aviso de sessão expirada). */
  formAlert(): Locator {
    return this.dialog().getByRole('alert');
  }

  async expectClosed(): Promise<void> {
    await expect(this.dialog()).toBeHidden();
  }
}
