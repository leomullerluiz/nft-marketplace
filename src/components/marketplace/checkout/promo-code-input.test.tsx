import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '@/test/a11y';
import { PromoCodeInput } from './promo-code-input';

const field = () => screen.getByRole('textbox', { name: 'Código promocional' });

describe('PromoCodeInput', () => {
  it('Enter aplica e limpa o campo quando deu certo', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn(async () => true);
    render(<PromoCodeInput onApply={onApply} onRemove={vi.fn()} />);
    await user.type(field(), 'kurio10{Enter}');
    expect(onApply).toHaveBeenCalledWith('kurio10');
    expect(field()).toHaveValue('');
  });

  it('erro associado ao campo e foco mantido nele', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn(async () => false);
    const { rerender } = render(<PromoCodeInput onApply={onApply} onRemove={vi.fn()} />);
    await user.type(field(), 'XYZ');
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    rerender(
      <PromoCodeInput onApply={onApply} onRemove={vi.fn()} error="Código promocional inválido." />,
    );
    expect(field()).toHaveFocus();
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(field()).toHaveAccessibleDescription('Código promocional inválido.');
    expect(field()).toHaveValue('XYZ');
  });

  it('digitar de novo limpa o erro', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    render(
      <PromoCodeInput onApply={vi.fn()} onRemove={vi.fn()} error="Inválido" onEdit={onEdit} />,
    );
    await user.type(field(), 'A');
    expect(onEdit).toHaveBeenCalled();
  });

  it('aplicado: chip com o código e "Remover" chama o callback', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    render(<PromoCodeInput appliedCode="KURIO10" onApply={vi.fn()} onRemove={onRemove} />);
    expect(screen.getByText('KURIO10')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remover cupom KURIO10' }));
    expect(onRemove).toHaveBeenCalled();
  });
});

describe('PromoCodeInput: acessibilidade', () => {
  it('sem violações do axe, com erro e com cupom aplicado', async () => {
    const { container, rerender } = render(
      <PromoCodeInput onApply={vi.fn()} onRemove={vi.fn()} error="Este código expirou." />,
    );
    await expectNoA11yViolations(container);
    rerender(<PromoCodeInput onApply={vi.fn()} onRemove={vi.fn()} appliedCode="KURIO10" />);
    await expectNoA11yViolations(container);
  });
});
