/**
 * Garantias da própria infra E2E (SPEC-08): isolamento, cenário por teste,
 * refresh sem reset, controle dos mocks, relógio e login por API.
 */
import { loginViaApi } from '../fixtures/auth';
import { expect, test } from '../fixtures/test';
import { HomePage, NftDetailPage } from '../pages';

const NFT_ID = 'emerald-ape-042';

test.describe('infra E2E', () => {
  test('cada teste começa das fixtures com o cenário padrão', async ({ page, mocks }) => {
    await new HomePage(page).goto();
    const state = await mocks.state();
    expect(state.activeScenario).toEqual(['default']);
    expect(state.orders).toHaveLength(0);
    expect(state.sessions).toHaveLength(0);
    // Só as requisições desta página, desde o reset.
    expect(state.requestLog.every((entry) => entry.path.startsWith('/'))).toBe(true);
  });

  test.describe('com cenário próprio', () => {
    test.use({ scenario: ['slow', 'favorites-fail'] });

    test('aplica o cenário antes do app iniciar', async ({ page, mocks }) => {
      await new HomePage(page).goto();
      expect((await mocks.state()).activeScenario).toEqual(['slow', 'favorites-fail']);
    });
  });

  test('refresh mantém o estado do banco simulado (sem novo reset)', async ({ page, mocks }) => {
    const detail = new NftDetailPage(page);
    await detail.goto(NFT_ID);
    await detail.expectHeading('Emerald Ape #042');
    await mocks.updateNft(NFT_ID, { price: '1.2345' });

    await page.reload();
    await detail.expectHeading('Emerald Ape #042');
    const nft = (await mocks.state()).nfts.find((item) => item.id === NFT_ID);
    expect(nft?.price).toBe('1.2345');
  });

  test('mocks.reset volta às fixtures', async ({ page, mocks }) => {
    await new HomePage(page).goto();
    const original = (await mocks.state()).nfts.find((item) => item.id === NFT_ID)?.price;
    await mocks.updateNft(NFT_ID, { price: '9.99' });
    await mocks.reset();
    expect((await mocks.state()).nfts.find((item) => item.id === NFT_ID)?.price).toBe(original);
  });

  test('alteração pelos mocks emite evento pelo servidor de socket', async ({ page, mocks }) => {
    await new HomePage(page).goto();
    await mocks.updateNft(NFT_ID, { price: '0.5' });
    const events = (await mocks.state()).events;
    expect(events.at(-1)).toMatchObject({ type: 'nft.updated', resource: { id: NFT_ID } });
    expect(await mocks.replayLastEvent('nft.updated')).toBe(true);
    expect(await mocks.emitStaleEvent(NFT_ID)).toBe(true);
  });

  test('login por API cria a sessão e grava como o app espera', async ({ page, mocks }) => {
    await new HomePage(page).goto();
    const auth = await loginViaApi(page, 'ana');
    expect(auth.user.displayName).toBe('Ana Lima');
    expect((await mocks.state()).sessions).toHaveLength(1);
    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('kurio:session') ?? 'null'),
    );
    expect(stored).toEqual({
      token: auth.session.token,
      expiresAt: auth.session.expiresAt,
      userId: auth.user.id,
    });
    expect(await mocks.expireSession(auth.user.id)).toBe(1);
  });

  test('relógio controlado convive com o MSW', async ({ page, mocks }) => {
    await page.clock.install({ time: new Date('2026-11-28T12:00:00-03:00') });
    const home = new HomePage(page);
    await home.goto();
    await home.expectHeading('Seja dono do futuro da arte digital');
    await mocks.ready();
    await page.clock.fastForward('01:00');
    expect(await page.evaluate(() => new Date().toISOString())).toMatch(/^2026-11-28T15:01/);
  });

  test('rota privada sem sessão redireciona guardando o destino', async ({ page }) => {
    await page.goto('/checkout/pagamento');
    await expect(page).toHaveURL('/entrar?redirect=%2Fcheckout%2Fpagamento');
  });
});
