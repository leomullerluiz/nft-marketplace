import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from './breadcrumb';

function Trail({ items }: { items: string[] }) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {items.map((label, index) => {
          const last = index === items.length - 1;
          return (
            <BreadcrumbItem key={label}>
              {last ? (
                <BreadcrumbPage>{label}</BreadcrumbPage>
              ) : (
                <>
                  <BreadcrumbLink href="#">{label}</BreadcrumbLink>
                  <BreadcrumbSeparator />
                </>
              )}
            </BreadcrumbItem>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

const meta = {
  title: 'UI/Breadcrumb',
  component: Trail,
  args: { items: ['Início', 'Mercado', 'Carrinho'] },
} satisfies Meta<typeof Trail>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Último item é a página atual (`aria-current="page"`). */
export const Cart: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('navigation', { name: 'Trilha de navegação' }),
    ).toBeInTheDocument();
    await expect(canvas.getByText('Carrinho')).toHaveAttribute('aria-current', 'page');
  },
};

export const Detail: Story = { args: { items: ['Início', 'Mercado', 'Emerald Ape #042'] } };
