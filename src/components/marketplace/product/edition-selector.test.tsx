import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { Edition } from '@/contracts';
import { EditionSelector } from './edition-selector';

const EDITIONS: Edition[] = [
  { id: '1-1', label: '1/1', supply: 1, available: 0, maxPerOrder: 1 },
  { id: '1-10', label: '1/10', supply: 10, available: 4, maxPerOrder: 2 },
  { id: '1-50', label: '1/50', supply: 50, available: 0, maxPerOrder: 3 },
  { id: 'open', label: 'ABERTA', supply: null, available: 999, maxPerOrder: 10 },
];

describe('EditionSelector', () => {
  it('nome acessível inclui "Esgotada"; esgotadas desabilitadas', () => {
    render(<EditionSelector editions={EDITIONS} value="1-10" onChange={vi.fn()} />);
    expect(screen.getByRole('group', { name: 'Edição' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '1/1 Esgotada' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '1/10' })).toHaveAttribute('aria-checked', 'true');
  });

  it('setas do teclado pulam as esgotadas', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<EditionSelector editions={EDITIONS} value="1-10" onChange={onChange} />);
    screen.getByRole('radio', { name: '1/10' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'ABERTA' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('open');
  });

  it('esgotada vinda da URL continua marcada', async () => {
    const { container } = render(
      <EditionSelector editions={EDITIONS} value="1-1" onChange={vi.fn()} />,
    );
    expect(screen.getByRole('radio', { name: '1/1 Esgotada' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
