import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { sampleWallet } from '@/test/contract-samples';
import { WalletSelector } from './wallet-selector';

const WALLETS = [
  sampleWallet({ id: 'w1', label: 'Principal', provider: 'metamask', network: 'ethereum' }),
  sampleWallet({
    id: 'w2',
    slot: 'secondary',
    label: 'Reserva',
    provider: 'coinbase',
    network: 'polygon',
  }),
];

function Harness() {
  const [value, setValue] = useState<string | null>('w1');
  return (
    <WalletSelector
      wallets={WALLETS}
      value={value}
      onChange={setValue}
      label="Carteira conectada"
    />
  );
}

describe('WalletSelector', () => {
  it('rótulo inclui apelido, provedor e rede; aria-checked na escolhida', () => {
    render(<Harness />);
    expect(screen.getByRole('radiogroup', { name: 'Carteira conectada' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Principal · MetaMask · Ethereum' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(
      screen.getByRole('radio', { name: 'Reserva · Coinbase Wallet · Polygon' }),
    ).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Selecionada')).toBeInTheDocument();
  });

  it('setas movem a seleção', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    screen.getByRole('radio', { name: /Principal/ }).focus();
    // Tecla segurada (como no teclado real): o Radix seleciona quando o foco chega.
    await user.keyboard('{ArrowDown>}');
    const reserva = screen.getByRole('radio', { name: /Reserva/ });
    await waitFor(() => expect(reserva).toHaveAttribute('aria-checked', 'true'));
    expect(reserva).toHaveFocus();
    await user.keyboard('{/ArrowDown}');
  });

  it('sem violações de acessibilidade', async () => {
    const { container } = render(<Harness />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
