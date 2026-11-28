import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from './pagination';

function CatalogPagination({ current = 1, total = 4 }: { current?: number; total?: number }) {
  const pages = Array.from({ length: Math.min(total, 4) }, (_, i) => i + 1);
  return (
    <Pagination>
      <PaginationContent>
        {current > 1 && (
          <PaginationItem>
            <PaginationPrevious href={`?pagina=${current - 1}`} />
          </PaginationItem>
        )}
        {pages.map((page) => (
          <PaginationItem key={page}>
            <PaginationLink href={`?pagina=${page}`} isActive={page === current}>
              {page}
            </PaginationLink>
          </PaginationItem>
        ))}
        {total > 4 && (
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
        )}
        {current < total && (
          <PaginationItem>
            <PaginationNext href={`?pagina=${current + 1}`} />
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  );
}

const meta = {
  title: 'UI/Pagination',
  component: CatalogPagination,
} satisfies Meta<typeof CatalogPagination>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Página 1: "Anterior" oculto, página ativa preenchida e marcada como atual. */
export const FirstPage: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('navigation', { name: 'Paginação' })).toBeInTheDocument();
    await expect(canvas.getByRole('link', { name: '1' })).toHaveAttribute('aria-current', 'page');
    await expect(canvas.queryByRole('link', { name: /anterior/i })).not.toBeInTheDocument();
  },
};

export const MiddlePage: Story = { args: { current: 2 } };

export const ManyPages: Story = { args: { current: 3, total: 7 } };
