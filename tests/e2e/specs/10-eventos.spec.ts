/**
 * SPEC-16 — tempo real (§9.10, parte NFT): eventos pelo socket.io-client real
 * e o servidor do MSW; duplicata, evento antigo, queda com reconciliação REST
 * e o cenário do carrinho (§7).
 */
import type { Page } from '@playwright/test';
import { addGuestCartItem } from '../fixtures/cart';
import { expect, test } from '../fixtures/test';
import { CartPage, NftDetailPage } from '../pages';

const NFT = 'emerald-ape-042';
const announcements = (page: Page) => page.locator('[aria-live="polite"]');

test.describe('tempo real', () => {
  test('detalhe aberto: preço muda e é anunciado; duplicata e evento antigo não mexem', async ({
    page,
    mocks,
  }) => {
    const detail = new NftDetailPage(page);
    await detail.goto(NFT);
    await detail.expectHeading('Emerald Ape #042');
    await mocks.ready();
    // Espera a conexão (o servidor registra o socket).
    await expect.poll(async () => (await mocks.state()).requestLog.length).toBeGreaterThan(0);

    await mocks.updateNft(NFT, { price: '1.31' });
    await expect(page.getByText('1.31 ETH').first()).toBeVisible();
    const banner = page.getByRole('region', { name: 'Atualizações em tempo real' });
    await expect(banner).toContainText('O preço de Emerald Ape #042 mudou de 1.19 para 1.31 ETH.');
    await expect(
      announcements(page).filter({ hasText: 'mudou de 1.19 para 1.31 ETH' }),
    ).toHaveCount(1);

    // Duplicata: nenhum aviso novo, nenhum refetch do detalhe.
    const detailRequests = async () =>
      (await mocks.state()).requestLog.filter((entry) => entry.path.endsWith(`/nfts/${NFT}`))
        .length;
    const before = await detailRequests();
    expect(await mocks.replayLastEvent('nft.updated')).toBe(true);
    await page.waitForTimeout(500);
    await expect(banner.locator('> div')).toHaveCount(1);
    expect(await detailRequests()).toBe(before);

    // Evento antigo (versão menor): o preço não regride.
    expect(await mocks.emitStaleEvent(NFT)).toBe(true);
    await page.waitForTimeout(500);
    await expect(page.getByText('1.31 ETH').first()).toBeVisible();
    await expect(page.getByText('1.19 ETH')).toHaveCount(0);
  });

  test('queda do socket: banner offline; mudança feita durante a queda aparece ao reconectar', async ({
    page,
    mocks,
  }) => {
    const detail = new NftDetailPage(page);
    await detail.goto(NFT);
    await detail.expectHeading('Emerald Ape #042');
    await mocks.ready();

    await mocks.setSocketOffline(true);
    const offline = page.getByRole('status').filter({ hasText: 'Conexão em tempo real perdida' });
    await expect(offline).toBeVisible();

    // Sem socket, o evento não chega: só a reconciliação REST traz o preço novo.
    await mocks.updateNft(NFT, { price: '1.5' });
    await page.waitForTimeout(300);
    await expect(page.getByText('1.5 ETH')).toHaveCount(0);

    await mocks.setSocketOffline(false);
    await expect(offline).toBeHidden({ timeout: 10_000 });
    await expect(page.getByText('1.5 ETH').first()).toBeVisible();
  });

  test('§7: NFT no carrinho muda de preço → aviso e resumo com nova cotação', async ({
    page,
    mocks,
  }) => {
    await page.goto('/');
    await addGuestCartItem(page, { nftId: NFT, editionId: '1-50', quantity: 1 });
    const cart = new CartPage(page);
    await cart.goto();
    await cart.expectLines(1);
    await cart.openSummary();
    await cart.expectTotal('1.206 ETH');

    await mocks.updateNft(NFT, { price: '1.31' });
    await expect(page.getByRole('region', { name: 'Atualizações em tempo real' })).toContainText(
      'O preço de Emerald Ape #042 mudou de 1.19 para 1.31 ETH.',
    );
    await cart.openSummary();
    // Nova cotação: 1.31 + 0.016.
    await cart.expectTotal('1.326 ETH');
    await expect(cart.lines('Emerald Ape #042')).toContainText('Preço atualizado');
  });

  // Logout de ana e login de bruno sem eventos de pedido de ana: SPEC-18 (pedidos).
});
