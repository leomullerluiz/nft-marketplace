import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { eth } from '@/lib/eth';
import { FilterSidebar, type FilterSidebarFacets } from './filter-sidebar';

const FACETS: FilterSidebarFacets = {
  collections: [
    { value: 'musica', label: 'Música', count: 65 },
    { value: 'arte-digital', label: 'Arte digital', count: 33 },
    { value: 'arte-3d', label: 'Arte 3D', count: 39 },
  ],
  networks: [
    { value: 'ethereum', label: 'Ethereum', count: 119 },
    { value: 'polygon', label: 'Polygon', count: 78 },
  ],
  priceRange: { min: eth('0.02'), max: eth('12.3') },
};

function setup(
  selection: { collections?: string[]; networks?: Array<'ethereum' | 'polygon'> } = {},
) {
  const props = {
    onToggleCollection: vi.fn(),
    onToggleNetwork: vi.fn(),
    onPriceApply: vi.fn(),
  };
  const utils = render(
    <FilterSidebar
      facets={FACETS}
      collections={selection.collections ?? []}
      networks={selection.networks ?? []}
      price={{}}
      {...props}
    />,
  );
  return { ...utils, ...props, user: userEvent.setup() };
}

describe('FilterSidebar', () => {
  it('checkboxes com nome acessível incluindo a contagem', () => {
    setup();
    expect(screen.getByRole('checkbox', { name: 'Música (65)' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Polygon (78)' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Coleções' })).toBeInTheDocument();
  });

  it('coleções em ordem alfabética (pt-BR)', () => {
    setup();
    const collections = screen.getByRole('group', { name: 'Coleções' });
    const names = Array.from(collections.querySelectorAll('label')).map((label) =>
      label.textContent?.replace(/\(\d+\)/, '').trim(),
    );
    expect(names).toEqual(['Arte 3D', 'Arte digital', 'Música']);
  });

  it('seleção múltipla chama os callbacks certos', async () => {
    const { user, onToggleCollection, onToggleNetwork } = setup({ collections: ['musica'] });
    expect(screen.getByRole('checkbox', { name: 'Música (65)' })).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: 'Arte digital (33)' }));
    await user.click(screen.getByText('Música'));
    await user.click(screen.getByRole('checkbox', { name: 'Polygon (78)' }));
    expect(onToggleCollection.mock.calls).toEqual([['arte-digital'], ['musica']]);
    expect(onToggleNetwork).toHaveBeenCalledWith('polygon');
  });

  it('sem facetas mostra o skeleton com aria-busy', () => {
    render(
      <FilterSidebar
        facets={undefined}
        collections={[]}
        networks={[]}
        price={{}}
        onToggleCollection={vi.fn()}
        onToggleNetwork={vi.fn()}
        onPriceApply={vi.fn()}
      />,
    );
    expect(screen.getByText('Carregando filtros…').parentElement).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('sem violações de acessibilidade', async () => {
    const { container } = setup({ networks: ['ethereum'] });
    expect(await axe(container)).toHaveNoViolations();
  });
});
