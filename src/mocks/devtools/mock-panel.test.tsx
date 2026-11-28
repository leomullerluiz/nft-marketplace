import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { kurioMocks } from '../control/api';
import { getNft } from '../db/repositories/catalog';
import { MockPanel } from './mock-panel';

async function openPanel() {
  const user = userEvent.setup();
  render(<MockPanel />);
  await user.click(screen.getByRole('button', { name: 'Abrir painel de mocks' }));
  return { user, panel: screen.getByRole('region', { name: 'Mocks' }) };
}

describe('painel de mocks', () => {
  it('abre, aplica cenários combinados e anuncia o resultado', async () => {
    const { user, panel } = await openPanel();
    await user.click(within(panel).getByRole('checkbox', { name: /^slow/ }));
    await user.click(within(panel).getByRole('checkbox', { name: /^favorites-fail/ }));
    await user.click(within(panel).getByRole('button', { name: 'Aplicar' }));
    expect(kurioMocks.getState().activeScenario).toEqual(['default', 'slow', 'favorites-fail']);
    expect(within(panel).getByRole('status')).toHaveTextContent(
      'Cenário: default, slow, favorites-fail',
    );
  });

  it('altera preço e estoque de um NFT pela API de controle', async () => {
    const { user, panel } = await openPanel();
    await user.type(within(panel).getByLabelText('Preço (ETH)'), '1,31');
    await user.type(within(panel).getByLabelText('Estoque'), '0');
    await user.click(within(panel).getByRole('button', { name: 'Aplicar mudança' }));
    const nft = getNft('emerald-ape-042')!;
    expect(nft.price).toBe('1.31');
    expect(nft.editions.find((e) => e.id === '1-50')?.available).toBe(0);
    expect(within(panel).getByRole('status')).toHaveTextContent(
      'nft.updated emitido para emerald-ape-042',
    );
  });

  it('preço inválido mostra falha sem alterar nada', async () => {
    const { user, panel } = await openPanel();
    await user.type(within(panel).getByLabelText('Preço (ETH)'), 'abc');
    await user.click(within(panel).getByRole('button', { name: 'Aplicar mudança' }));
    expect(within(panel).getByRole('status')).toHaveTextContent('Falhou: preço inválido');
    expect(getNft('emerald-ape-042')?.price).toBe('1.19');
  });

  it('socket offline/online e Esc fecha', async () => {
    const { user, panel } = await openPanel();
    await user.click(within(panel).getByRole('button', { name: 'Socket offline' }));
    expect(kurioMocks.getState().socket.offline).toBe(true);
    await user.click(within(panel).getByRole('button', { name: 'Religar socket' }));
    expect(kurioMocks.getState().socket.offline).toBe(false);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Mocks' })).not.toBeInTheDocument();
  });

  it('ao reabrir, mostra os cenários ativos mesmo se mudaram por fora', async () => {
    const { user } = await openPanel();
    await user.keyboard('{Escape}');
    kurioMocks.setScenario(['payment-rejected']);
    await user.click(screen.getByRole('button', { name: 'Abrir painel de mocks' }));
    const panel = screen.getByRole('region', { name: 'Mocks' });
    expect(within(panel).getByRole('checkbox', { name: /^payment-rejected/ })).toBeChecked();
    expect(within(panel).getByRole('checkbox', { name: /^default/ })).not.toBeChecked();
  });

  it('sem violações de acessibilidade', async () => {
    await openPanel();
    expect(await axe(document.body)).toHaveNoViolations();
  });
});
