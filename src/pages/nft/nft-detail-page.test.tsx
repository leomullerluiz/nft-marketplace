import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { api } from '@/services/api';
import { renderApp } from '@/test/app';

const title = (name: string) => screen.findByRole('heading', { level: 1, name });

describe('NftDetailPage', () => {
  it('acesso direto: nome, preço, edições e abas', async () => {
    await renderApp('/nft/emerald-ape-042');
    await title('Emerald Ape #042');
    expect(screen.getAllByText('1.19 ETH').length).toBeGreaterThan(0);
    expect(screen.getByRole('radio', { name: '1/50' })).toBeEnabled();
    expect(screen.getByRole('radio', { name: '1/1 Esgotada' })).toBeDisabled();
    expect(
      screen.getByRole('tab', { name: 'Avaliações de colecionadores (19)' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Contrato inteligente ERC-721 verificado/)).toBeInTheDocument();
  });

  it('escolher a edição vai para a URL (link direto e refresh)', async () => {
    const { router, user } = await renderApp('/nft/emerald-ape-042');
    await title('Emerald Ape #042');
    await user.click(screen.getByRole('radio', { name: '1/50' }));
    await waitFor(() =>
      expect(router.state.location.href).toBe('/nft/emerald-ape-042?edicao=1-50'),
    );
    expect(screen.getByText('Máx. 3 por pedido')).toBeInTheDocument();
  });

  it('edição esgotada pela URL: alerta e compra desabilitada', async () => {
    await renderApp('/nft/emerald-ape-042?edicao=1-1');
    await title('Emerald Ape #042');
    expect(screen.getByRole('alert')).toHaveTextContent('Esta edição está esgotada');
    expect(screen.getByRole('button', { name: 'Comprar NFT' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Adicionar ao carrinho' })).toBeDisabled();
  });

  it('adicionar respeita o que já está no carrinho', async () => {
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    const { user } = await renderApp('/nft/emerald-ape-042?edicao=1-50');
    await title('Emerald Ape #042');
    await waitFor(() =>
      expect(screen.getByText('Máx. 3 por pedido · 2 já no seu carrinho')).toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: 'Aumentar' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Adicionar ao carrinho' }));
    await waitFor(() =>
      expect(screen.getByText(/Você atingiu o limite desta edição/)).toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: 'Carrinho, 3 itens' })).toBeInTheDocument();
  });

  it('Comprar NFT adiciona e leva ao carrinho', async () => {
    const { router, user } = await renderApp('/nft/emerald-ape-042?edicao=1-50');
    await title('Emerald Ape #042');
    await user.click(screen.getByRole('button', { name: 'Comprar NFT' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/carrinho'));
    const cart = await api.cart.get();
    expect(cart.items).toEqual([expect.objectContaining({ editionId: '1-50', quantity: 1 })]);
  });

  it('NFT inexistente: 404 específico com sugestões', async () => {
    await renderApp('/nft/nao-existe');
    await title('NFT não encontrado');
    const suggestions = await screen.findByRole('heading', { level: 2, name: 'Talvez você goste' });
    expect(within(suggestions.parentElement!).getAllByRole('link').length).toBeGreaterThan(0);
  });

  it('sem violações de acessibilidade', async () => {
    const { container } = await renderApp('/nft/emerald-ape-042');
    await title('Emerald Ape #042');
    expect(await axe(container)).toHaveNoViolations();
  });
});
