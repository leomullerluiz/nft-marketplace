import { expect, type Page, type PageAssertionsToHaveScreenshotOptions } from '@playwright/test';

/** Data fixa da regressão visual (recibo, datas relativas). */
export const VISUAL_TIME = new Date('2026-07-29T12:00:00-03:00');

/** Antes do primeiro `goto`: relógio fixo (o tempo anda a partir daqui). */
export async function freezeClock(page: Page): Promise<void> {
  await page.clock.install({ time: VISUAL_TIME });
}

/**
 * Espera a tela "assentar": fontes carregadas, imagens (inclusive as lazy)
 * decodificadas e nenhum skeleton na tela.
 */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const images = Array.from(document.images);
    for (const image of images) image.loading = 'eager';
    await Promise.all(
      images.map((image) =>
        image.complete
          ? image.decode().catch(() => undefined)
          : new Promise((resolve) => {
              image.addEventListener('load', resolve, { once: true });
              image.addEventListener('error', resolve, { once: true });
            }),
      ),
    );
  });
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
}

/** Screenshot da página inteira com as regras de estabilidade da SPEC-20. */
export async function expectScreen(
  page: Page,
  name: string,
  options: PageAssertionsToHaveScreenshotOptions = {},
): Promise<void> {
  await settle(page);
  await expect(page).toHaveScreenshot(name, {
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
    ...options,
  });
}
