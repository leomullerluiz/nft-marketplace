/**
 * SPEC-14/15 — área de conta (§9.8): perfil (edição persistida, conflito de
 * usuário, avatar, senha, layout responsivo) e carteiras (validação,
 * persistência, secundária igual à principal e remoção).
 */
import type { Page } from '@playwright/test';
import { loginViaApi } from '../fixtures/auth';
import { USERS } from '../fixtures/users';
import { expect, test } from '../fixtures/test';
import { AuthPage, ProfilePage, WalletsPage } from '../pages';

/** PNG 1×1 válido. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==',
  'base64',
);

async function openProfile(page: Page) {
  await page.goto('/');
  await loginViaApi(page, 'ana');
  const profile = new ProfilePage(page);
  await profile.goto();
  await expect(profile.form()).toBeVisible();
  return profile;
}

test.describe('perfil', () => {
  test('editar o nome de exibição: refresh mantém e o header reflete @desktop', async ({
    page,
  }) => {
    const profile = await openProfile(page);
    const name = profile.field('Nome de exibição');
    await name.fill('Ana Souza');
    await profile.save();
    await expect(page.getByText('Perfil atualizado').first()).toBeVisible();
    await expect(profile.accountMenu('Ana Souza')).toBeVisible();

    await page.reload();
    await expect(profile.field('Nome de exibição')).toHaveValue('Ana Souza');
    await expect(profile.accountMenu('Ana Souza')).toBeVisible();
  });

  test('nome de usuário de bruno: erro no campo com foco', async ({ page }) => {
    const profile = await openProfile(page);
    const username = profile.field('Nome de usuário');
    await username.fill('bruno');
    await profile.save();
    await expect(username).toBeFocused();
    await expect(username).toHaveAccessibleDescription(/Este nome de usuário já está em uso/);
  });

  test('avatar: PNG aparece; GIF e arquivo grande são recusados; remover volta às iniciais', async ({
    page,
  }) => {
    const profile = await openProfile(page);
    await profile
      .avatarInput()
      .setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
    const photo = page.getByRole('img', { name: 'Foto do perfil de Ana Lima' });
    await expect(photo).toHaveAttribute('src', /^data:image\/png;base64,/);

    await page.reload();
    await expect(photo).toBeVisible();

    await profile
      .avatarInput()
      .setInputFiles({ name: 'anim.gif', mimeType: 'image/gif', buffer: PNG });
    await expect(page.getByText('Use uma imagem PNG, JPG ou WebP')).toBeVisible();
    await profile.avatarInput().setInputFiles({
      name: 'grande.png',
      mimeType: 'image/png',
      buffer: Buffer.alloc(2 * 1024 * 1024 + 1),
    });
    await expect(page.getByText('A imagem pode ter no máximo 2 MB')).toBeVisible();

    await page.getByRole('button', { name: 'Remover foto' }).click();
    await expect(photo).toHaveCount(0);
    await expect(page.locator('main').getByText('AL', { exact: true })).toBeVisible();
  });

  test('senha: atual errada → erro; válida → sucesso; o login usa a nova senha', async ({
    page,
  }) => {
    const profile = await openProfile(page);
    const form = profile.passwordForm();
    await profile.field('Senha atual', form).fill('errada');
    await profile.field('Nova senha', form).fill('Nova@2026x');
    await profile.field('Confirmar nova senha', form).fill('Nova@2026x');
    await form.getByRole('button', { name: 'Alterar senha' }).click();
    await expect(profile.field('Senha atual', form)).toBeFocused();
    await expect(profile.field('Senha atual', form)).toHaveAccessibleDescription(
      'A senha atual está incorreta',
    );

    await profile.field('Senha atual', form).fill(USERS.ana.password);
    await form.getByRole('button', { name: 'Alterar senha' }).click();
    await expect(page.getByText('Senha alterada').first()).toBeVisible();
    await expect(profile.field('Nova senha', form)).toHaveValue('');

    // Sai (pela navegação da conta) e entra com a nova senha.
    await profile.accountNav().getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL('/');
    const auth = new AuthPage(page);
    await auth.gotoLogin('/perfil');
    await auth.fillLogin(USERS.ana.email, USERS.ana.password);
    await expect(auth.formAlert()).toHaveText('E-mail ou senha incorretos');
    await auth.field('Senha').fill('Nova@2026x');
    await auth.dialog().getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL('/perfil');
  });

  test('1 coluna no mobile/tablet, sem rolagem horizontal @mobile @responsive', async ({
    page,
  }) => {
    const profile = await openProfile(page);
    const [first, second] = await Promise.all([
      profile.field('Nome de exibição').boundingBox(),
      profile.field('Nome de usuário').boundingBox(),
    ]);
    expect(first?.x).toBe(second?.x);
    expect(second!.y).toBeGreaterThan(first!.y);
    const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(widths[0]).toBeLessThanOrEqual(widths[1]!);
  });
});

test.describe('carteiras', () => {
  test('bruno: endereço inválido → erro; corrige → salva; refresh mantém', async ({ page }) => {
    await page.goto('/');
    await loginViaApi(page, 'bruno');
    const wallets = new WalletsPage(page);
    await wallets.goto();
    const primary = wallets.section('Carteira principal');
    await expect(page.getByText(/necessária para comprar/)).toBeVisible();

    await wallets.field(primary, 'Apelido').fill('Minha');
    await wallets.field(primary, 'Endereço da carteira').fill('0x123');
    await primary.getByRole('button', { name: 'Salvar carteira' }).click();
    const address = wallets.field(primary, 'Endereço da carteira');
    await expect(address).toBeFocused();
    await expect(address).toHaveAccessibleDescription(
      'Informe um endereço 0x com 40 caracteres hexadecimais',
    );

    await address.fill(`0x${'b'.repeat(40)}`);
    await primary.getByRole('button', { name: 'Salvar carteira' }).click();
    await expect(page.getByText('Carteira principal salva').first()).toBeVisible();

    await page.reload();
    await expect(wallets.field(wallets.section('Carteira principal'), 'Apelido')).toHaveValue(
      'Minha',
    );
    await expect(
      wallets.field(wallets.section('Carteira principal'), 'Endereço da carteira'),
    ).toHaveValue(`0x${'b'.repeat(40)}`);
  });

  test('"Igual à carteira principal" cria a secundária; remover pede confirmação', async ({
    page,
  }) => {
    await page.goto('/');
    await loginViaApi(page, 'ana');
    const wallets = new WalletsPage(page);
    await wallets.goto();
    const secondary = wallets.section('Carteira secundária');
    await expect(secondary.getByRole('article', { name: /Reserva/ })).toBeVisible();

    await wallets.sameAsPrimary().check();
    const card = secondary.getByRole('article', { name: /Principal, MetaMask/ });
    await expect(card).toContainText('Igual à carteira principal');

    await card.getByRole('button', { name: 'Ações da carteira Principal' }).click();
    await page.getByRole('menuitem', { name: 'Remover' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Remover carteira secundária?' });
    await confirm.getByRole('button', { name: 'Remover' }).click();
    await expect(
      secondary.getByText('Você ainda não adicionou uma carteira secundária.'),
    ).toBeVisible();

    await page.reload();
    await expect(
      wallets
        .section('Carteira secundária')
        .getByText('Você ainda não adicionou uma carteira secundária.'),
    ).toBeVisible();
  });

  // Carteiras como opções no pagamento: coberto na SPEC-17 (tela de pagamento).
});
