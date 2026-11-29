import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { eth } from '@/lib/eth';
import { expectNoA11yViolations } from '@/test/a11y';
import { PriceRangeFilter } from './price-range-filter';

const BOUNDS = { min: eth('0.02'), max: eth('12.3') };

function setup(value = {}) {
  const onApply = vi.fn();
  const utils = render(<PriceRangeFilter bounds={BOUNDS} value={value} onApply={onApply} />);
  return { ...utils, onApply, user: userEvent.setup() };
}

const minInput = () => screen.getByLabelText('Mínimo (ETH)');
const maxInput = () => screen.getByLabelText('Máximo (ETH)');

describe('PriceRangeFilter', () => {
  it('setas do teclado movem os polegares e atualizam os campos', async () => {
    const { user } = setup();
    const lower = screen.getByRole('slider', { name: 'Preço mínimo' });
    lower.focus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(minInput()).toHaveValue('0.04');
    const upper = screen.getByRole('slider', { name: 'Preço máximo' });
    upper.focus();
    await user.keyboard('{ArrowLeft}');
    expect(maxInput()).toHaveValue('12.29');
    expect(screen.getByText('Preço: 0.04 – 12.29 ETH')).toBeInTheDocument();
  });

  it('aceita vírgula e ponto e emite EthString', async () => {
    const { user, onApply } = setup();
    await user.clear(minInput());
    await user.type(minInput(), '0,5');
    await user.clear(maxInput());
    await user.type(maxInput(), '3.25');
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(onApply).toHaveBeenCalledWith('0.5', '3.25');
  });

  it('min > max é bloqueado com mensagem ligada aos campos', async () => {
    const { user, onApply } = setup();
    await user.clear(minInput());
    await user.type(minInput(), '5');
    await user.clear(maxInput());
    await user.type(maxInput(), '1{Enter}');
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'O preço mínimo não pode ser maior que o máximo.',
    );
    expect(minInput()).toHaveAttribute('aria-invalid', 'true');
    expect(minInput()).toHaveAccessibleDescription(
      'O preço mínimo não pode ser maior que o máximo.',
    );
  });

  it('valor inválido é recusado', async () => {
    const { user, onApply } = setup();
    await user.clear(maxInput());
    await user.type(maxInput(), 'abc');
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Informe valores válidos');
  });

  it('faixa inteira não vira filtro (undefined)', async () => {
    const { user, onApply } = setup();
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(onApply).toHaveBeenCalledWith(undefined, undefined);
  });

  it('acompanha a faixa aplicada quando ela muda por fora', () => {
    const { rerender } = setup({ min: eth('1'), max: eth('2') });
    expect(minInput()).toHaveValue('1');
    rerender(<PriceRangeFilter bounds={BOUNDS} value={{}} onApply={vi.fn()} />);
    expect(minInput()).toHaveValue('0.02');
    expect(maxInput()).toHaveValue('12.3');
  });
});

describe('PriceRangeFilter: acessibilidade', () => {
  it('sem violações do axe', async () => {
    const { container } = render(<PriceRangeFilter bounds={BOUNDS} value={{}} onApply={vi.fn()} />);
    await expectNoA11yViolations(container);
  });
});
