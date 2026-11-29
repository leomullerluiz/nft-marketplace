import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { eth } from '@/lib/eth';
import { sampleNftSummary } from '@/test/contract-samples';
import { renderWithProviders } from '@/test/render';
import { NftCard } from './nft-card';

const NFT = sampleNftSummary({
  id: 'neon-vessel-552',
  name: 'Neon Vessel #552',
  price: eth('1.99'),
  oldPrice: eth('2.29'),
  badge: 'RARO',
});

describe('NftCard', () => {
  it('o nome é o link para o detalhe', async () => {
    await renderWithProviders(<NftCard nft={NFT} />);
    expect(screen.getByRole('link', { name: 'Neon Vessel #552' })).toHaveAttribute(
      'href',
      '/nft/neon-vessel-552',
    );
    expect(screen.getByText('RARO')).toBeInTheDocument();
  });

  it('ações alcançáveis por teclado (ficam visíveis no foco)', async () => {
    const onAddToCart = vi.fn();
    const onFavorite = vi.fn();
    const { user } = await renderWithProviders(
      <NftCard nft={NFT} onAddToCart={onAddToCart} onFavorite={onFavorite} isFavorite />,
    );
    await user.tab();
    expect(
      screen.getByRole('button', { name: 'Adicionar Neon Vessel #552 ao carrinho' }),
    ).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onAddToCart).toHaveBeenCalledWith(NFT);
    await user.tab();
    const favorite = screen.getByRole('button', { name: 'Remover Neon Vessel #552 dos favoritos' });
    expect(favorite).toHaveFocus();
    expect(favorite).toHaveAttribute('aria-pressed', 'true');
    // O contêiner das ações aparece com focus-within (não só no hover).
    expect(favorite.parentElement?.className).toContain('group-focus-within:opacity-100');
  });

  it('preço promocional com texto acessível', async () => {
    await renderWithProviders(<NftCard nft={NFT} />);
    const previous = screen.getByText('2.29 ETH', { exact: false }).closest('del');
    expect(previous).toHaveTextContent('Preço anterior: 2.29 ETH');
    expect(screen.getByText('Preço atual:', { exact: false }).parentElement).toHaveTextContent(
      'Preço atual: 1.99 ETH',
    );
  });

  it('ampliar abre a arte grande em um diálogo', async () => {
    const { user } = await renderWithProviders(<NftCard nft={NFT} />);
    await user.click(screen.getByRole('button', { name: 'Ampliar Neon Vessel #552' }));
    const dialog = await screen.findByRole('dialog', { name: 'Neon Vessel #552' });
    expect(within(dialog).getByRole('link', { name: 'Ver detalhes' })).toHaveAttribute(
      'href',
      '/nft/neon-vessel-552',
    );
  });

  it('mobile: coração no canto só com favoritar; sem ações de hover', async () => {
    await renderWithProviders(<NftCard nft={NFT} variant="mobile" onFavorite={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Favoritar Neon Vessel #552' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ampliar/ })).not.toBeInTheDocument();
  });

  it('sem violações de acessibilidade', async () => {
    const { container } = await renderWithProviders(
      <NftCard nft={NFT} onAddToCart={vi.fn()} onFavorite={vi.fn()} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
