/**
 * SPEC-19 — auditoria de acessibilidade e reflow (§8): todas as rotas, nos 3
 * viewports (`@responsive` roda em desktop, mobile e tablet), sem violações
 * sérias/críticas do axe e sem rolagem horizontal; reflow a 400% (320 px).
 */
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { loginViaApi } from '../fixtures/auth';
import { addGuestCartItem, addUserCartItem } from '../fixtures/cart';
import { anaAtCheckout, anaPlacesOrder } from '../fixtures/checkout';
import { expect, test } from '../fixtures/test';
import { OrderPage } from '../pages';

interface RouteCase {
  name: string;
  /** Prepara o estado e navega; devolve quando a tela está pronta. */
  open(page: Page): Promise<void>;
}

const h1 = (page: Page) => page.locator('#conteudo').getByRole('heading', { level: 1 });

async function asAna(page: Page, path: string, withItem = false) {
  await page.goto('/');
  const auth = await loginViaApi(page, 'ana');
  if (withItem) await addUserCartItem(page, auth.session.token);
  await page.goto(path);
}

export const ROUTES: RouteCase[] = [
  {
    name: 'Início',
    open: async (page) => {
      await page.goto('/');
      await expect(page.getByRole('list', { name: 'Resultados do catálogo' })).toBeVisible();
    },
  },
  {
    name: 'Detalhe',
    open: async (page) => {
      await page.goto('/nft/emerald-ape-042');
      await expect(h1(page)).toHaveText('Emerald Ape #042');
    },
  },
  {
    name: 'Carrinho',
    open: async (page) => {
      await page.goto('/');
      await addGuestCartItem(page);
      await page.goto('/carrinho');
      await expect(page.getByText('Emerald Ape #042').first()).toBeVisible();
    },
  },
  {
    name: 'Pagamento',
    open: async (page) => {
      await asAna(page, '/checkout/pagamento', true);
      await expect(page.getByRole('radiogroup', { name: 'Carteira e rede' })).toBeVisible();
    },
  },
  {
    name: 'Pedido',
    open: async (page) => {
      await anaPlacesOrder(page);
      await expect(page.getByRole('article').first()).toBeVisible();
    },
  },
  {
    name: 'Login',
    open: async (page) => {
      await page.goto('/entrar');
      await expect(page.getByRole('dialog')).toBeVisible();
    },
  },
  {
    name: 'Cadastro',
    open: async (page) => {
      await page.goto('/cadastro');
      await expect(page.getByRole('dialog')).toBeVisible();
    },
  },
  {
    name: 'Perfil',
    open: async (page) => {
      await asAna(page, '/perfil');
      await expect(page.getByRole('form', { name: 'Perfil do colecionador' })).toBeVisible();
    },
  },
  {
    name: 'Carteiras',
    open: async (page) => {
      await asAna(page, '/carteiras');
      await expect(
        page.getByRole('heading', { level: 2, name: 'Carteira principal' }),
      ).toBeVisible();
    },
  },
  {
    name: 'Favoritos',
    open: async (page) => {
      await asAna(page, '/favoritos');
      await expect(page.getByRole('list', { name: 'NFTs favoritados' })).toBeVisible();
    },
  },
  {
    name: '404',
    open: async (page) => {
      await page.goto('/rota-que-nao-existe');
      await expect(h1(page)).toHaveText('Página não encontrada');
    },
  },
];

/** Violações sérias/críticas (WCAG 2.1 A/AA), em texto legível no relatório. */
async function seriousViolations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map(
      (violation) =>
        `${violation.id}: ${violation.help} → ${violation.nodes.map((node) => node.target.join(' ')).join(' | ')}`,
    );
}

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

test.describe('acessibilidade por rota', () => {
  for (const route of ROUTES) {
    test(`${route.name}: sem violações sérias e sem rolagem horizontal @responsive`, async ({
      page,
    }) => {
      await route.open(page);
      // Espera animações de entrada (diálogos) antes de medir contraste.
      await page.waitForTimeout(300);
      expect(await seriousViolations(page)).toEqual([]);
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('acessibilidade com diálogos abertos', () => {
  test('revisão do pedido @responsive', async ({ page }) => {
    const checkout = await anaAtCheckout(page);
    await checkout.connect();
    await checkout.openReview();
    await page.waitForTimeout(300);
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('recibo confirmado e transação simulada @responsive', async ({ page, mocks }) => {
    const orderId = await anaPlacesOrder(page);
    await mocks.resolveOrder(orderId, 'confirmed');
    const receipt = await new OrderPage(page).expectConfirmed();
    await page.waitForTimeout(300);
    expect(await seriousViolations(page)).toEqual([]);
    await receipt.getByRole('button', { name: 'Ver no Etherscan' }).click();
    await expect(page.getByRole('dialog', { name: 'Transação simulada' })).toBeVisible();
    await page.waitForTimeout(300);
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('zoom da galeria @responsive', async ({ page }) => {
    await page.goto('/nft/emerald-ape-042');
    await page.getByRole('button', { name: 'Ampliar imagem' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(300);
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('filtros em gaveta @mobile', async ({ page }) => {
    await page.goto('/');
    await page
      .getByRole('button', { name: /^Filtros/ })
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: 'Filtros' })).toBeVisible();
    await page.waitForTimeout(300);
    expect(await seriousViolations(page)).toEqual([]);
  });
});

test.describe('reflow a 400% (1280 → 320 px)', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const route of ROUTES) {
    test(`${route.name}: sem rolagem horizontal a 320 px @mobile`, async ({ page }) => {
      await route.open(page);
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });
  }
});
