import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { ToggleGroup, ToggleGroupItem } from './toggle-group';

function Editions({ onValueChange = vi.fn() }: { onValueChange?: (value: string) => void }) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      aria-label="Edição"
      defaultValue="1-50"
      onValueChange={onValueChange}
    >
      <ToggleGroupItem value="1-1">1/1</ToggleGroupItem>
      <ToggleGroupItem value="1-10" soldOut>
        1/10
      </ToggleGroupItem>
      <ToggleGroupItem value="1-50">1/50</ToggleGroupItem>
      <ToggleGroupItem value="open">ABERTA</ToggleGroupItem>
    </ToggleGroup>
  );
}

describe('ToggleGroupItem', () => {
  it('item esgotado é desabilitado e mostra "Esgotada" (não só cor)', () => {
    render(<Editions />);
    const soldOut = screen.getByRole('radio', { name: /1\/10/ });
    expect(soldOut).toBeDisabled();
    expect(soldOut).toHaveAccessibleName('1/10 Esgotada');
    expect(screen.getByText('1/10')).toHaveClass('line-through');
  });

  it('a navegação por setas pula o item esgotado', async () => {
    const user = userEvent.setup();
    render(<Editions />);
    await user.tab();
    expect(screen.getByRole('radio', { name: '1/50' })).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: '1/1' })).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: '1/50' })).toHaveFocus();
  });

  it('clicar no esgotado não altera a seleção', async () => {
    const onValueChange = vi.fn();
    render(<Editions onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole('radio', { name: /1\/10/ }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: '1/50' })).toHaveAttribute('aria-checked', 'true');
  });

  it('item ativo usa contorno Primary e negrito', () => {
    render(<Editions />);
    const active = screen.getByRole('radio', { name: '1/50' });
    expect(active).toHaveAttribute('data-state', 'on');
    expect(active.className).toContain('data-[state=on]:border-primary');
    expect(active.className).toContain('data-[state=on]:font-bold');
  });

  it('não tem violações de acessibilidade', async () => {
    const { container } = render(<Editions />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
