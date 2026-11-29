import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { sampleQuote } from '@/test/contract-samples';
import { OrderReviewDialog, type OrderReviewDialogProps } from './order-review-dialog';

const CHANGES: OrderReviewDialogProps['changes'] = [
  {
    id: 'price',
    text: 'O preço de Emerald Ape #042 (edição 1/50) subiu.',
    before: '1.19 ETH',
    after: '1.31 ETH',
    tone: 'up',
  },
  {
    id: 'total',
    text: 'O total do pedido mudou.',
    before: '26.846 ETH',
    after: '27.086 ETH',
    tone: 'up',
  },
];

function setup(props: Partial<OrderReviewDialogProps> = {}) {
  const handlers = {
    onOpenChange: vi.fn(),
    onAcknowledge: vi.fn(),
    onConfirm: vi.fn(),
    onRefresh: vi.fn(),
    onBackToCart: vi.fn(),
  };
  const utils = render(
    <>
      <button type="button">Fora do diálogo</button>
      <OrderReviewDialog
        open
        quote={sampleQuote()}
        walletLabel="Principal · MetaMask"
        networkLabel="Ethereum"
        changes={[]}
        acknowledged={false}
        canConfirm
        blockReason={null}
        expiresInMs={105_000}
        {...handlers}
        {...props}
      />
    </>,
  );
  return { ...utils, ...handlers, user: userEvent.setup() };
}

describe('OrderReviewDialog', () => {
  it('foco preso no diálogo; Esc fecha', async () => {
    const { user, onOpenChange } = setup();
    const dialog = screen.getByRole('dialog', { name: 'Revisar pedido' });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    for (let index = 0; index < 8; index += 1) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('valores, carteira, rede e validade da cotação', () => {
    setup();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('list', { name: 'Itens do pedido' }).children).toHaveLength(2);
    expect(within(dialog).getByText('Principal · MetaMask')).toBeInTheDocument();
    expect(within(dialog).getByText('26.846 ETH')).toBeInTheDocument();
    expect(within(dialog).getByText('Cotação válida por 1:45')).toHaveAttribute('aria-live', 'off');
  });

  it('mudanças em lista com antes/depois; confirmar bloqueado com motivo acessível', async () => {
    const { user, onAcknowledge, onConfirm } = setup({
      changes: CHANGES,
      canConfirm: false,
      blockReason: 'Aceite os novos valores para confirmar.',
    });
    const list = screen.getByRole('list', { name: 'Mudanças nos valores' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByText('De 1,19 ETH para 1,31 ETH')).toHaveClass('sr-only');
    expect(items[0]).toHaveTextContent('1.19 ETH → 1.31 ETH');

    const confirm = screen.getByRole('button', { name: 'Confirmar compra' });
    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAccessibleDescription('Aceite os novos valores para confirmar.');
    await user.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Aceitar novos valores' }));
    expect(onAcknowledge).toHaveBeenCalled();
  });

  it('desatualizada ou expirada: "Atualizar valores"', async () => {
    const { user, onRefresh, rerender } = setup({ stale: true, canConfirm: false });
    expect(screen.getByText('Os valores mudaram. Atualize a revisão.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Atualizar valores' }));
    expect(onRefresh).toHaveBeenCalled();
    rerender(
      <OrderReviewDialog
        open
        quote={sampleQuote()}
        walletLabel="Principal · MetaMask"
        networkLabel="Ethereum"
        changes={[]}
        acknowledged={false}
        canConfirm={false}
        blockReason="A cotação expirou. Atualize os valores."
        expired
        expiresInMs={0}
        onOpenChange={vi.fn()}
        onAcknowledge={vi.fn()}
        onConfirm={vi.fn()}
        onRefresh={vi.fn()}
        onBackToCart={vi.fn()}
      />,
    );
    expect(screen.getByText('Cotação expirada')).toBeInTheDocument();
  });

  it('esgotado: "Voltar ao carrinho" no lugar de confirmar', async () => {
    const { user, onBackToCart } = setup({
      blocked: true,
      canConfirm: false,
      blockReason: 'Alguns itens não estão mais disponíveis. Volte ao carrinho para ajustar.',
      changes: [
        { id: 'sold', text: 'A edição 1/50 de Emerald Ape #042 esgotou.', tone: 'blocked' },
      ],
    });
    expect(screen.queryByRole('button', { name: 'Confirmar compra' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Aceitar novos valores' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Voltar ao carrinho' }));
    expect(onBackToCart).toHaveBeenCalled();
  });

  it('enviando: não fecha e o botão fica ocupado', async () => {
    const { user, onOpenChange } = setup({ submitting: true, canConfirm: false });
    await user.keyboard('{Escape}');
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Confirmar compra/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeDisabled();
  });

  it('sem violações de acessibilidade', async () => {
    setup({
      changes: CHANGES,
      canConfirm: false,
      blockReason: 'Aceite os novos valores para confirmar.',
    });
    expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations();
  });
});
