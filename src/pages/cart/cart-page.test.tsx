import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { updateNft } from '@/mocks/db/repositories/catalog';
import { api } from '@/services/api';
import { renderApp } from '@/test/app';

async function withItems() {
  await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
  await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-10', quantity: 1 });
}

const summary = () => screen.getByRole('region', { name: 'Resumo do pedido' });

describe('CartPage', () => {
  it('vazio: mensagem e "Explorar NFTs"', async () => {
    await renderApp('/carrinho');
    expect(await screen.findByText('Seu carrinho está vazio')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explorar NFTs' })).toHaveAttribute(
      'href',
      '/#catalogo',
    );
  });

  it('itens e total exatamente como a cotação devolveu', async () => {
    await withItems();
    const { user } = await renderApp('/carrinho');
    const list = await screen.findByRole('list', { name: 'Itens do carrinho' });
    expect(within(list).getAllByRole('article')).toHaveLength(2);
    // 1.19 + 1.19 + 0.016 de taxa (Ethereum).
    await waitFor(() =>
      expect(within(summary()).getAllByText('2.396 ETH').length).toBeGreaterThan(0),
    );
    await user.click(within(summary()).getByRole('button', { name: /Ver detalhes e cupom/ }));
    expect(within(summary()).getByText('2.38 ETH')).toBeInTheDocument();
  });

  it('cupom: KURIO10 aplica; XYZ mostra inválido no campo', async () => {
    await withItems();
    const { user } = await renderApp('/carrinho');
    await screen.findByRole('list', { name: 'Itens do carrinho' });
    await user.click(within(summary()).getByRole('button', { name: /Ver detalhes e cupom/ }));
    const field = within(summary()).getByRole('textbox', { name: 'Código promocional' });
    await user.type(field, 'XYZ{Enter}');
    await waitFor(() => expect(field).toHaveAccessibleDescription('Código promocional inválido.'));
    await user.clear(field);
    await user.type(field, 'KURIO10{Enter}');
    expect(
      await within(summary()).findByRole('button', { name: 'Remover cupom KURIO10' }),
    ).toBeInTheDocument();
    // 10% de 2.38 = 0.238 → total 2.38 − 0.238 + 0.016 = 2.158.
    await waitFor(() =>
      expect(within(summary()).getAllByText('2.158 ETH').length).toBeGreaterThan(0),
    );
  });

  it('remover tira a linha na hora', async () => {
    await withItems();
    const { user } = await renderApp('/carrinho');
    const list = await screen.findByRole('list', { name: 'Itens do carrinho' });
    await user.click(within(list).getAllByRole('button', { name: 'Remover Emerald Ape #042' })[0]!);
    await waitFor(() => expect(within(list).getAllByRole('article')).toHaveLength(1));
    // Foco vai para a linha que ficou (SPEC-19).
    const remaining = within(list).getByRole('article');
    await waitFor(() => expect(remaining).toContainElement(document.activeElement as HTMLElement));

    await user.click(within(remaining).getByRole('button', { name: /^Remover / }));
    // Sem linhas: foco no título do carrinho.
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Carrinho de NFTs' })).toHaveFocus(),
    );
  });

  it('estoque insuficiente: alerta na linha e "Conectar e finalizar" bloqueado', async () => {
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 3 });
    updateNft('emerald-ape-042', { editions: [{ id: '1-50', available: 2 }] });
    const { user } = await renderApp('/carrinho');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Restam 2 unidades.');
    const cta = within(summary()).getByRole('button', { name: 'Conectar e finalizar' });
    expect(cta).toBeDisabled();
    expect(cta).toHaveAccessibleDescription('Resolva os itens indisponíveis acima para continuar.');
    await user.click(within(alert).getByRole('button', { name: 'Ajustar para 2' }));
    await waitFor(() =>
      expect(
        within(summary()).getByRole('link', { name: 'Conectar e finalizar' }),
      ).toBeInTheDocument(),
    );
  });

  it('sem violações de acessibilidade', async () => {
    await withItems();
    const { container } = await renderApp('/carrinho');
    await screen.findByRole('list', { name: 'Itens do carrinho' });
    expect(await axe(container)).toHaveNoViolations();
  });
});
