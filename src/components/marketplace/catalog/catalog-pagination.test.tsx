import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '@/test/a11y';
import { CatalogPagination } from './catalog-pagination';
import { pageItems } from './page-items';

describe('pageItems', () => {
  it('primeira, última e vizinhas da atual, com saltos', () => {
    expect(pageItems(1, 7)).toEqual([1, 2, 'gap', 7]);
    expect(pageItems(4, 7)).toEqual([1, 'gap', 3, 4, 5, 'gap', 7]);
    expect(pageItems(2, 3)).toEqual([1, 2, 3]);
  });
});

describe('CatalogPagination', () => {
  it('marca a página atual e navega', async () => {
    const onPageChange = vi.fn();
    const user = userEvent.setup();
    render(<CatalogPagination page={2} totalPages={7} onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: 'Página 2' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByText('2 de 7')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Próxima página' }));
    await user.click(screen.getByRole('button', { name: 'Página 7' }));
    expect(onPageChange.mock.calls).toEqual([[3], [7]]);
  });

  it('desabilita Anterior na primeira e some com uma página só', () => {
    const { rerender } = render(
      <CatalogPagination page={1} totalPages={3} onPageChange={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled();
    rerender(<CatalogPagination page={1} totalPages={1} onPageChange={vi.fn()} />);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});

describe('CatalogPagination: acessibilidade', () => {
  it('sem violações do axe', async () => {
    const { container } = render(
      <CatalogPagination page={2} totalPages={7} onPageChange={vi.fn()} />,
    );
    await expectNoA11yViolations(container);
  });
});
