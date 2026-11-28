import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './card';

function SummaryCard() {
  return (
    <Card className="max-w-sm">
      <CardHeader>
        <CardTitle>Resumo da carteira</CardTitle>
        <CardDescription>Valores da cotação mais recente.</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-[1fr_auto] gap-y-2 text-body">
        <span className="text-muted-foreground">Subtotal</span>
        <span className="text-accent-foreground">26.83 ETH</span>
        <span className="text-muted-foreground">Taxa de rede</span>
        <span className="text-accent-foreground">0.016 ETH</span>
        <span className="font-bold">Total</span>
        <span className="font-bold text-accent-foreground">26.846 ETH</span>
      </CardContent>
      <CardFooter>
        <Button className="w-full">Conectar e finalizar</Button>
      </CardFooter>
    </Card>
  );
}

const meta = {
  title: 'UI/Card',
  component: SummaryCard,
} satisfies Meta<typeof SummaryCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Surface Card com borda Border; base de quase todos os blocos. */
export const Default: Story = {};
