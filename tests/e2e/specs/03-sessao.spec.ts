/**
 * SPEC-09 — sessão e autenticação (§9.3 e parte do §9.11): cadastro, login,
 * expiração durante a navegação e o checkout, logout e troca de usuário sem
 * vazamento de dados.
 *
 * O header (Entrar/menu da conta) só aparece a partir de 768px: os testes que
 * dependem dele são `@desktop`; o fluxo em tela cheia tem a variante `@mobile`.
 */
import { addGuestCartItem } from '../fixtures/cart';
import { USERS } from '../fixtures/users';
import { expect, test } from '../fixtures/test';
import { AuthPage, CheckoutPage, HomePage, NftDetailPage } from '../pages';

const DRAFT_KEY = (userId: string) => `kurio:checkout-draft:${userId}`;
/** Validade padrão da sessão simulada: 30 min. */
const PAST_SESSION_TTL = '31:00';

test.describe('sessão', () => {
  test('cadastro com sucesso entra na conta e o refresh mantém a sessão @desktop', async ({
    page,
  }) => {
    const home = new HomePage(page);
    const auth = new AuthPage(page);
    await home.goto();
    await auth.openFromHeader();
    await auth.tab('Criar conta');
    await auth.signUp({ username: 'nova_conta', email: 'nova@kurio.dev', password: 'Senha@123' });

    await auth.expectClosed();
    await expect(home.accountMenu('nova_conta')).toBeVisible();
    await expect(page.getByText('Conta criada')).toBeVisible();

    await page.reload();
    await expect(home.accountMenu('nova_conta')).toBeVisible();
    const stored = await page.evaluate(() => localStorage.getItem('kurio:session') ?? '');
    expect(stored).not.toContain('Senha@123');
  });

  test.describe('com e-mail já cadastrado', () => {
    test.use({ scenario: 'signup-conflict' });

    test('mostra o erro no campo e move o foco para ele', async ({ page }) => {
      const auth = new AuthPage(page);
      await auth.gotoSignUp();
      await auth.signUp({
        username: 'outra_conta',
        email: 'novo@kurio.dev',
        password: 'Senha@123',
      });
      const email = auth.field('E-mail');
      await expect(email).toBeFocused();
      await expect(email).toHaveAttribute('aria-invalid', 'true');
      await expect(email).toHaveAccessibleDescription('Este e-mail já está cadastrado');
    });
  });

  test('login inválido avisa; login válido a partir do checkout volta para o checkout', async ({
    page,
  }) => {
    const auth = new AuthPage(page);
    await page.goto('/checkout/pagamento');
    await expect(page).toHaveURL('/entrar?redirect=%2Fcheckout%2Fpagamento');
    // Item de visitante: vai para o carrinho de ana no login (o pagamento exige itens).
    await addGuestCartItem(page);

    await auth.fillLogin(USERS.ana.email, 'senha-errada');
    await expect(auth.formAlert()).toHaveText('E-mail ou senha incorretos');
    await expect(auth.formAlert()).toBeFocused();
    await expect(page).toHaveURL(/\/entrar/);

    await auth.field('Senha').fill(USERS.ana.password);
    await auth.dialog().getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL('/checkout/pagamento');
    await auth.expectHeading('Pagamento');
  });

  test('expiração em rota pública mantém a página e oferece entrar de novo @desktop', async ({
    page,
    mocks,
  }) => {
    await page.clock.install();
    const detail = new NftDetailPage(page);
    const auth = new AuthPage(page);
    await auth.gotoLogin('/nft/emerald-ape-042');
    await auth.login('ana');
    await detail.expectHeading('Emerald Ape #042');

    await mocks.expireSession('u-ana');
    await page.clock.fastForward(PAST_SESSION_TTL);

    const toast = page.getByRole('listitem').filter({ hasText: 'Sua sessão expirou' });
    await expect(toast).toBeVisible();
    await expect(page).toHaveURL('/nft/emerald-ape-042');
    await expect(detail.header().getByRole('link', { name: 'Entrar' })).toBeVisible();

    await toast.getByRole('button', { name: 'Entrar' }).click();
    await expect(auth.dialog()).toBeVisible();
    await auth.login('ana');
    await auth.expectClosed();
    await expect(page).toHaveURL('/nft/emerald-ape-042');
    await expect(detail.accountMenu(USERS.ana.displayName)).toBeVisible();
  });

  test('expiração em rota privada leva ao login com aviso e retorna após entrar', async ({
    page,
    mocks,
  }) => {
    await page.clock.install();
    const auth = new AuthPage(page);
    await auth.gotoLogin('/carteiras');
    await auth.login('ana');
    await auth.expectHeading('Carteiras');

    await mocks.expireSession('u-ana');
    await page.clock.fastForward(PAST_SESSION_TTL);

    await expect(page).toHaveURL('/entrar?redirect=%2Fcarteiras&motivo=sessao-expirada');
    await expect(auth.formAlert()).toHaveText(
      'Sua sessão expirou. Entre novamente para continuar de onde parou.',
    );
    await auth.login('ana');
    await expect(page).toHaveURL('/carteiras');
    await auth.expectHeading('Carteiras');
  });

  test('expiração durante o checkout: o rascunho volta para o mesmo usuário e some para outro', async ({
    page,
    mocks,
  }) => {
    await page.clock.install();
    const auth = new AuthPage(page);
    const checkout = new CheckoutPage(page);
    await auth.gotoLogin('/checkout/pagamento');
    await addGuestCartItem(page);
    await auth.login('ana');
    await auth.expectHeading('Pagamento');
    // Rascunho que o formulário de pagamento grava (SPEC-17).
    await checkout.openCollectorForm();
    await checkout.field('Observação do colecionador \\(opcional\\)').fill('Para a coleção');
    await expect
      .poll(() => page.evaluate((key) => sessionStorage.getItem(key), DRAFT_KEY('u-ana')))
      .toContain('Para a coleção');

    await mocks.expireSession('u-ana');
    await page.clock.fastForward(PAST_SESSION_TTL);
    await expect(page).toHaveURL(/motivo=sessao-expirada/);

    await auth.login('ana');
    await expect(page).toHaveURL('/checkout/pagamento');
    await checkout.openCollectorForm();
    await expect(checkout.field('Observação do colecionador \\(opcional\\)')).toHaveValue(
      'Para a coleção',
    );

    // Expira de novo e quem entra é outra pessoa: o rascunho de ana é descartado.
    await mocks.expireSession('u-ana');
    await page.clock.fastForward(PAST_SESSION_TTL);
    await expect(page).toHaveURL(/motivo=sessao-expirada/);
    await auth.login('bruno');
    await expect(page).toHaveURL('/checkout/pagamento');
    expect(
      await page.evaluate((key) => sessionStorage.getItem(key), DRAFT_KEY('u-ana')),
    ).toBeNull();
  });

  test('logout: rotas privadas voltam a pedir login e os dados privados somem @desktop', async ({
    page,
  }) => {
    const home = new HomePage(page);
    const auth = new AuthPage(page);
    await home.goto();
    await addGuestCartItem(page);
    await auth.openFromHeader();
    await auth.login('ana');
    await auth.expectClosed();
    // Carrinho de visitante juntado ao de ana.
    await expect(home.cartLink()).toHaveAccessibleName('Carrinho, 2 itens');

    await page.goto('/favoritos');
    await home.expectHeading('Lista de interesse');
    await home.signOut();
    await expect(page).toHaveURL('/');
    await expect(home.header().getByRole('link', { name: 'Entrar' })).toBeVisible();
    await expect(home.cartLink()).toHaveAccessibleName('Carrinho, vazio');
    expect(await page.evaluate(() => localStorage.getItem('kurio:session'))).toBeNull();

    for (const path of ['/favoritos', '/carteiras', '/perfil']) {
      await page.goto(path);
      await expect(page).toHaveURL(`/entrar?redirect=${encodeURIComponent(path)}`);
    }
  });

  test('troca de usuário (ana → sair → bruno) não mostra nada de ana @desktop', async ({
    page,
    mocks,
  }) => {
    const home = new HomePage(page);
    const auth = new AuthPage(page);
    await home.goto();
    await addGuestCartItem(page);
    await auth.openFromHeader();
    await auth.login('ana');
    await expect(home.cartLink()).toHaveAccessibleName('Carrinho, 2 itens');
    const anaToken = (await mocks.state()).sessions.at(-1)?.token;

    await home.signOut();
    await auth.openFromHeader();
    await auth.login('bruno');
    await auth.expectClosed();

    await expect(home.accountMenu(USERS.bruno.displayName)).toBeVisible();
    // Só o item que já era de bruno (nenhum dos 2 de ana).
    await expect(home.cartLink()).toHaveAccessibleName('Carrinho, 1 item');
    await home.accountMenu().click();
    await expect(page.getByRole('menu')).toContainText(USERS.bruno.displayName);
    await expect(page.getByRole('menu')).not.toContainText(USERS.ana.displayName);
    await page.keyboard.press('Escape');

    // Sessão de ana revogada no servidor; nenhum dado de ana no navegador.
    const state = await mocks.state();
    expect(state.sessions.find((session) => session.token === anaToken)?.revoked).toBe(true);
    // O banco simulado (o "servidor") também mora no localStorage: fica de fora.
    const storage = await page.evaluate(() =>
      JSON.stringify(
        [localStorage, sessionStorage].flatMap((store) =>
          Object.entries(store).filter(([key]) => !key.startsWith('kurio:mock-')),
        ),
      ),
    );
    expect(storage).not.toContain('u-ana');
    // Pedido de ana aberto por bruno (acesso negado): `10-eventos.spec.ts`.
  });

  test('teclado: abre pelo header, navega pelas abas e Esc devolve o foco @desktop', async ({
    page,
  }) => {
    const home = new HomePage(page);
    const auth = new AuthPage(page);
    await home.goto();
    const entrar = home.header().getByRole('link', { name: 'Entrar' });
    await entrar.focus();
    await page.keyboard.press('Enter');
    await expect(auth.dialog()).toBeVisible();
    await expect(page).toHaveURL('/?auth=entrar&redirect=%2F');

    const loginTab = auth.dialog().getByRole('tab', { name: 'Entrar' });
    await loginTab.focus();
    await page.keyboard.press('ArrowRight');
    const signUpTab = auth.dialog().getByRole('tab', { name: 'Criar conta' });
    await expect(signUpTab).toBeFocused();
    await expect(signUpTab).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/auth=cadastro/);

    // Tab não sai do diálogo.
    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press('Tab');
      expect(
        await auth.dialog().evaluate((dialog) => dialog.contains(document.activeElement)),
      ).toBe(true);
    }

    await page.keyboard.press('Escape');
    await auth.expectClosed();
    await expect(page).toHaveURL('/');
    await expect(entrar).toBeFocused();
  });

  test('mobile: Perfil leva ao login em tela cheia e voltar retorna @mobile', async ({ page }) => {
    const home = new HomePage(page);
    const auth = new AuthPage(page);
    await home.goto();
    await home.bottomNav().getByRole('link', { name: 'Perfil' }).click();
    await expect(page).toHaveURL('/entrar?redirect=%2Fperfil');

    const dialog = auth.dialog();
    await expect(dialog).toBeVisible();
    // Tela cheia (espera o fim da animação de abertura).
    await expect
      .poll(async () => (await dialog.boundingBox())?.width)
      .toBe(page.viewportSize()?.width);
    await expect(dialog.getByRole('tablist')).toBeHidden();
    await expect(dialog.getByRole('button', { name: 'Crie uma conta' })).toBeVisible();

    await dialog.getByRole('button', { name: 'Voltar' }).click();
    await expect(page).toHaveURL('/');

    await home.bottomNav().getByRole('link', { name: 'Perfil' }).click();
    await auth.login('ana');
    await expect(page).toHaveURL('/perfil');
    await auth.expectHeading('Perfil do colecionador');
  });
});
