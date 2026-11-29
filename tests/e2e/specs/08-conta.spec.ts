/**
 * SPEC-14 — perfil do colecionador (§9.8, parte perfil): edição persistida,
 * conflito de usuário, avatar, troca de senha e layout responsivo.
 */
import type { Page } from '@playwright/test';
import { loginViaApi } from '../fixtures/auth';
import { USERS } from '../fixtures/users';
import { expect, test } from '../fixtures/test';
import { AuthPage, ProfilePage } from '../pages';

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
