import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from './table';

const rows = [
  ['Emerald Ape #042', '1.19 ETH', '1/50', '2', '2.38 ETH'],
  ['Neon Vessel #552', '1.99 ETH', '1/10', '1', '1.99 ETH'],
  ['Golden Beat #207', '0.75 ETH', 'ABERTA', '3', '2.25 ETH'],
];

function CartTable() {
  return (
    <Table>
      <TableCaption className="sr-only">Itens do carrinho</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>NFT</TableHead>
          <TableHead>Preço</TableHead>
          <TableHead>Edição</TableHead>
          <TableHead>Qtd.</TableHead>
          <TableHead className="text-right">Total</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(([name, price, edition, qty, total]) => (
          <TableRow key={name}>
            <TableCell className="font-medium">{name}</TableCell>
            <TableCell className="text-accent-foreground">{price}</TableCell>
            <TableCell>{edition}</TableCell>
            <TableCell className="tabular-nums">{qty}</TableCell>
            <TableCell className="text-right text-accent-foreground">{total}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={4}>Subtotal</TableCell>
          <TableCell className="text-right">6.62 ETH</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

const meta = {
  title: 'UI/Table',
  component: CartTable,
  parameters: {
    docs: {
      description: {
        component:
          'Tabela semântica (caption, cabeçalhos). Valores ilustrativos: na aplicação, totais vêm sempre da cotação da API.',
      },
    },
  },
} satisfies Meta<typeof CartTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Cart: Story = {
  play: async ({ canvasElement }) => {
    const table = within(canvasElement).getByRole('table', { name: 'Itens do carrinho' });
    await expect(within(table).getAllByRole('columnheader')).toHaveLength(5);
  },
};
