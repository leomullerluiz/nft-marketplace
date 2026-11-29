import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { sampleOrder } from '@/test/contract-samples';
import { TransactionReceipt } from './transaction-receipt';

describe('TransactionReceipt', () => {
  it('confirmado: mensagem, faixa, itens e valores do snapshot; "Ver no Etherscan"', async () => {
    const onViewTransaction = vi.fn();
    render(<TransactionReceipt order={sampleOrder()} onViewTransaction={onViewTransaction} />);
    const receipt = screen.getByRole('article', { name: 'Seus NFTs agora estão na sua carteira' });
    expect(within(receipt).getByText('0xaaaa…aaaa')).toBeInTheDocument();
    expect(
      within(receipt).getByRole('button', { name: 'Copiar ID da transação' }),
    ).toBeInTheDocument();
    const table = within(receipt).getByRole('table', { name: /NFTs comprados/ });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveTextContent('Emerald Ape #042 (x 2)1/502.38 ETH');
    expect(within(receipt).getByText('Desconto (KURIO10)')).toBeInTheDocument();
    expect(within(receipt).getAllByText('2.158 ETH')).toHaveLength(2); // faixa + total
    expect(within(receipt).getByText(/Transação confirmada na Ethereum/)).toBeInTheDocument();
    await userEvent.click(within(receipt).getByRole('button', { name: 'Ver no Etherscan' }));
    expect(onViewTransaction).toHaveBeenCalled();
    expect(await axe(receipt)).toHaveNoViolations();
  });

  it('pendente: aguardando a rede, ocupado e com o aviso de que pode fechar', () => {
    render(
      <TransactionReceipt order={sampleOrder({ status: 'pending', version: 1, txHash: null })} />,
    );
    const receipt = screen.getByRole('article', {
      name: 'Aguardando confirmação na rede Ethereum',
    });
    expect(receipt).toHaveAttribute('aria-busy', 'true');
    expect(within(receipt).getByText('KUR-000123')).toBeInTheDocument();
    expect(within(receipt).getByText('Principal · MetaMask')).toBeInTheDocument();
    expect(
      within(receipt).getByText(
        'Você pode fechar esta página; o pedido continua sendo processado.',
      ),
    ).toBeInTheDocument();
    expect(within(receipt).queryByRole('button', { name: 'Ver no Etherscan' })).toBeNull();
  });

  it('recusado: motivo, itens no carrinho e caminhos de volta', async () => {
    const onRetry = vi.fn();
    const onBackToCart = vi.fn();
    render(
      <TransactionReceipt
        order={sampleOrder({
          status: 'rejected',
          txHash: null,
          failureReason: 'Saldo insuficiente na carteira',
        })}
        onRetry={onRetry}
        onBackToCart={onBackToCart}
      />,
    );
    const receipt = screen.getByRole('article', { name: 'Pagamento recusado' });
    expect(within(receipt).getByText('Saldo insuficiente na carteira')).toBeInTheDocument();
    expect(within(receipt).getByText(/Seus itens continuam no carrinho/)).toBeInTheDocument();
    await userEvent.click(within(receipt).getByRole('button', { name: 'Tentar novamente' }));
    await userEvent.click(within(receipt).getByRole('button', { name: 'Voltar ao carrinho' }));
    expect(onRetry).toHaveBeenCalled();
    expect(onBackToCart).toHaveBeenCalled();
  });
});
