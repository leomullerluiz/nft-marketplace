/**
 * SPEC-11 — detalhe do NFT (§9.2): acesso direto, 404, edição esgotada,
 * limite de quantidade, volta ao catálogo e compra pela barra do mobile.
 */
import { expect, test } from '../fixtures/test';
import { HomePage, NftDetailPage } from '../pages';

const NFT = 'emerald-ape-042';

test.describe('detalhe do NFT', () => {
  test('acesso direto e refresh: nome, preço e edição na URL', async ({ page }) => {
    const detail = new NftDetailPage(page);
    await detail.goto(NFT);
    await detail.expectHeading('Emerald Ape #042');
    await expect(page.getByText('1.19 ETH').first()).toBeVisible();
    await expect(detail.edition('1/50')).toBeEnabled();
    await detail.selectEdition('1/50');
    await expect(page).toHaveURL(`/nft/${NFT}?edicao=1-50`);

    await page.reload();
    await detail.expectHeading('Emerald Ape #042');
    await expect(detail.edition('1/50')).toHaveAttribute('aria-checked', 'true');
  });

  test('NFT inexistente mostra o 404 com volta ao catálogo', async ({ page }) => {
    const detail = new NftDetailPage(page);
    await detail.goto('nao-existe');
    await detail.expectHeading('NFT não encontrado');
    await page.getByRole('link', { name: 'Voltar ao catálogo' }).click();
    await expect(page).toHaveURL('/#catalogo');
  });

  test('edição esgotada pela URL: alerta e compra desabilitada', async ({ page }) => {
    const detail = new NftDetailPage(page);
    await detail.goto(NFT, '1-1');
    await expect(detail.soldOutAlert()).toBeVisible();
    await expect(detail.edition('1/1')).toBeDisabled();
    await expect(detail.buyButton().filter({ visible: true })).toBeDisabled();
    await expect(detail.addToCartButton().filter({ visible: true })).toBeDisabled();
  });

  test('limite: + para no máximo e considera o que já está no carrinho', async ({ page }) => {
    const detail = new NftDetailPage(page);
    await detail.goto(NFT, '1-50');
    await detail.expectHeading('Emerald Ape #042');
    await detail.increase().click();
    await detail.increase().click();
    await expect(detail.quantity()).toHaveValue('3');
    await expect(detail.increase()).toBeDisabled();

    await detail.quantity().fill('2');
    await detail.quantity().press('Enter');
    await detail.addToCartButton().filter({ visible: true }).click();
    await expect(page.getByText('Adicionado ao carrinho')).toBeVisible();
    await expect(page.getByText('Máx. 3 por pedido · 2 já no seu carrinho')).toBeVisible();
    await expect(detail.quantity()).toHaveValue('1');
    await expect(detail.increase()).toBeDisabled();

    await detail.addToCartButton().filter({ visible: true }).click();
    await expect(page.getByText(/Você atingiu o limite desta edição/)).toBeVisible();
    await expect(detail.buyButton().filter({ visible: true })).toBeDisabled();
  });

  test('catálogo → detalhe → voltar preserva filtros e página', async ({ page }) => {
    const home = new HomePage(page);
    await home.goto('?redes=ethereum&pagina=2');
    await home.expectResults();
    const [first] = await home.cards();
    await home.openNft(first!.name);
    const detail = new NftDetailPage(page);
    await detail.expectHeading(first!.name);

    await page.goBack();
    await expect(page).toHaveURL('/?redes=ethereum&pagina=2');
    await home.expectResults();
    await expect(home.results().getByRole('link', { name: first!.name })).toBeVisible();
  });

  test('mobile: barra fixa com quantidade e "Comprar NFT" leva ao carrinho @mobile', async ({
    page,
    mocks,
  }) => {
    const detail = new NftDetailPage(page);
    await detail.goto(NFT, '1-50');
    await detail.expectHeading('Emerald Ape #042');
    const buy = page.getByRole('button', { name: 'Comprar NFT' });
    await expect(buy).toBeInViewport();
    await detail.increase().click();
    await expect(detail.quantity()).toHaveValue('2');
    await buy.click();
    await expect(page).toHaveURL('/carrinho');
    const carts = (await mocks.state()).carts;
    const lines = carts.flatMap((cart) => cart.lines);
    expect(lines).toContainEqual(
      expect.objectContaining({ nftId: NFT, editionId: '1-50', quantity: 2 }),
    );
  });
});
