import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '@/test/a11y';
import { QuantityStepper } from './quantity-stepper';

function Controlled({ max = 3, initial = 1, onChange = vi.fn() }) {
  const [value, setValue] = useState(initial);
  return (
    <QuantityStepper
      value={value}
      max={max}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

const field = () => screen.getByRole('spinbutton', { name: 'Quantidade' });

describe('QuantityStepper', () => {
  it('− desabilitado no mínimo e + no máximo', async () => {
    const user = userEvent.setup();
    render(<Controlled max={2} />);
    expect(screen.getByRole('button', { name: 'Diminuir' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Aumentar' }));
    expect(field()).toHaveValue('2');
    expect(screen.getByRole('button', { name: 'Aumentar' })).toBeDisabled();
    expect(field()).toHaveAttribute('aria-valuemax', '2');
  });

  it('valor acima do máximo é ajustado e anunciado', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled max={3} onChange={onChange} />);
    await user.clear(field());
    await user.type(field(), '9{Enter}');
    expect(field()).toHaveValue('3');
    expect(onChange).toHaveBeenLastCalledWith(3);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Quantidade ajustada para 3 (máximo permitido).',
    );
  });

  it('setas ↑/↓ alteram', async () => {
    const user = userEvent.setup();
    render(<Controlled max={3} />);
    field().focus();
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(field()).toHaveValue('3');
    await user.keyboard('{ArrowDown}');
    expect(field()).toHaveValue('2');
  });

  it('não aceita decimais nem negativos', async () => {
    const user = userEvent.setup();
    render(<Controlled max={10} />);
    await user.clear(field());
    await user.type(field(), '-2.5');
    expect(field()).toHaveValue('25');
    await user.clear(field());
    await user.tab();
    expect(field()).toHaveValue('1');
  });

  it('desabilitado não altera', () => {
    render(<QuantityStepper value={1} max={3} onChange={vi.fn()} disabled />);
    expect(field()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Aumentar' })).toBeDisabled();
  });
});

describe('QuantityStepper: acessibilidade', () => {
  it('sem violações do axe (inclusive no limite)', async () => {
    const { container } = render(<Controlled max={1} />);
    await expectNoA11yViolations(container);
  });
});
