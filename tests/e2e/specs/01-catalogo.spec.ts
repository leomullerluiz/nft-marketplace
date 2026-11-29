/**
 * SPEC-10 — catálogo da Início (§9.1): busca, filtros combinados, paginação,
 * ordenação, histórico/refresh, vazio e respostas fora de ordem.
 */
import { expect, test } from '../fixtures/test';
import { HomePage } from '../pages';

test.describe('catálogo', () => {
  test('busca "Ape" vai para a URL e encontra Emerald Ape #042', async ({ page }) => {
    const home = new HomePage(page);
    await home.goto();
    await home.expectResults();
    await home.search('Ape');
    await expect(page).toHaveURL(/[?&]busca=Ape(&|#|$)/);
    await expect(home.results().getByRole('link', { name: 'Emerald Ape #042' })).toBeVisible();
    const cards = await home.cards();
    expect(cards.length).toBeGreaterThan(0);
  });

  test('filtros combinados (Música + Polygon + preço) refletem na URL e nos cards', async ({
    page,
  }) => {
    const home = new HomePage(page);
    await home.goto();
    await home.expectResults();

    await home.toggleFilter(/^Música/);
    await expect(page).toHaveURL(/colecoes=musica/);
    await home.toggleFilter(/^Polygon/);
    await expect(page).toHaveURL(/redes=polygon/);
    await home.applyPrice('0,3', '1');
    await expect(page).toHaveURL(/min=0\.3/);
    await expect(page).toHaveURL(/max=1(&|#|$)/);
    await home.closeFilters();

    await expect(
      home
        .filtersTrigger()
        .or(page.getByRole('list', { name: 'Filtros ativos' }))
        .first(),
    ).toBeVisible();
    await expect(home.announcement()).toHaveText(/encontrad/);
    const cards = await home.cards();
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(card.meta).toBe('Música · Polygon');
      expect(card.price).toBeGreaterThanOrEqual(0.3);
      expect(card.price).toBeLessThanOrEqual(1);
    }
  });

  test('ir para a página 2 e mudar a ordem volta para a página 1', async ({ page }) => {
    const home = new HomePage(page);
    await home.goto();
    await home.expectResults();
    await home.goToPage('next');
    await expect(page).toHaveURL(/pagina=2/);
    await home.sortBy('Maior preço');
    await expect(page).toHaveURL(/ordem=maior-preco/);
    await expect(page).not.toHaveURL(/pagina=/);
  });

  test('"Menor preço" ordena os preços em ordem crescente', async ({ page }) => {
    const home = new HomePage(page);
    await home.goto();
    await home.expectResults();
    await home.sortBy('Menor preço');
    await expect(page).toHaveURL(/ordem=menor-preco/);
    await expect(home.results().getByRole('link').first()).toHaveText('Quiet Pixel #001');
    const prices = (await home.cards()).map((card) => card.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test('voltar/avançar restauram filtro, ordem e página; refresh mantém tudo', async ({ page }) => {
    const home = new HomePage(page);
    await home.goto();
    await home.expectResults();
    await home.toggleFilter(/^Ethereum/);
    await home.closeFilters();
    await expect(page).toHaveURL('/?redes=ethereum');
    await home.sortBy('Mais populares');
    await expect(page).toHaveURL('/?redes=ethereum&ordem=populares');
    await home.goToPage('next');
    await expect(page).toHaveURL('/?redes=ethereum&ordem=populares&pagina=2');

    await page.goBack();
    await expect(page).toHaveURL('/?redes=ethereum&ordem=populares');
    await page.goBack();
    await expect(page).toHaveURL('/?redes=ethereum');
    await expect(page.getByRole('combobox', { name: 'Ordenar por' })).toHaveText(
      'Listados recentemente',
    );
    await page.goForward();
    await page.goForward();
    await expect(page).toHaveURL('/?redes=ethereum&ordem=populares&pagina=2');
    await expect(
      page
        .getByRole('navigation', { name: 'Paginação do catálogo' })
        .locator('[aria-current="page"]:visible'),
    ).toHaveText(/^2/);

    await page.reload();
    await home.expectResults();
    await expect(page).toHaveURL('/?redes=ethereum&ordem=populares&pagina=2');
    await expect(page.getByRole('combobox', { name: 'Ordenar por' })).toHaveText('Mais populares');
    for (const card of await home.cards()) expect(card.meta).toContain('Ethereum');
  });

  test.describe('sem resultados', () => {
    test.use({ scenario: 'empty' });

    test('mostra o estado vazio com "Limpar filtros"', async ({ page }) => {
      const home = new HomePage(page);
      await home.goto('?colecoes=musica');
      await expect(page.getByText('Nenhum NFT encontrado para esses filtros')).toBeVisible();
      await page.getByRole('button', { name: 'Limpar filtros' }).last().click();
      await expect(page).toHaveURL('/');
    });
  });

  test.describe('respostas fora de ordem', () => {
    test.use({ scenario: 'out-of-order' });

    test('o resultado final é o da última busca', async ({ page }) => {
      const home = new HomePage(page);
      await home.goto();
      await home.expectResults();
      await home.search('ape');
      await home.search('nomad');
      await expect(page).toHaveURL(/busca=nomad/);
      await expect(home.results().getByRole('link', { name: 'Sage Nomad #009' })).toBeVisible();
      // Depois do tempo em que a busca "ape" responderia, nada dela aparece.
      await page.waitForTimeout(1500);
      const names = (await home.cards()).map((card) => card.name);
      expect(names.every((name) => /nomad/i.test(name))).toBe(true);
    });
  });

  test('mobile: filtros no painel inferior, foco preso e devolvido ao botão @mobile', async ({
    page,
  }) => {
    const home = new HomePage(page);
    await home.goto();
    await home.expectResults();
    const trigger = home.filtersTrigger();
    await trigger.click();
    const sheet = page.getByRole('dialog', { name: 'Filtros' });
    await expect(sheet).toBeVisible();
    for (let step = 0; step < 8; step += 1) {
      await page.keyboard.press('Tab');
      expect(await sheet.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    }
    await sheet.getByRole('checkbox', { name: /^Solana/ }).click();
    await expect(page).toHaveURL(/redes=solana/);
    await expect(sheet.getByRole('button', { name: /^Ver \d+ resultados?$/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(page.getByRole('button', { name: 'Filtros (1)' })).toBeFocused();
  });
});
