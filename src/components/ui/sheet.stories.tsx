import type { Meta, StoryObj } from '@storybook/react-vite';
import { SlidersHorizontal } from 'lucide-react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { Button } from './button';
import { Checkbox } from './checkbox';
import { Label } from './label';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './sheet';

const collections = ['Arte 3D', 'Arte digital', 'Fotografia', 'Música'];

function FiltersSheet({ side = 'bottom' }: { side?: 'bottom' | 'right' }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">
          <SlidersHorizontal /> Filtros
        </Button>
      </SheetTrigger>
      <SheetContent side={side} className="max-h-[85vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Filtros</SheetTitle>
          <SheetDescription>Combine coleções, faixa de preço e rede.</SheetDescription>
        </SheetHeader>
        <fieldset className="my-6 grid gap-3">
          <legend className="mb-2 text-body font-bold">Coleções</legend>
          {collections.map((name) => (
            <div key={name} className="flex items-center gap-2">
              <Checkbox id={`col-${name}`} />
              <Label htmlFor={`col-${name}`}>{name}</Label>
            </div>
          ))}
        </fieldset>
        <SheetFooter>
          <SheetClose asChild>
            <Button className="w-full">Ver 42 resultados</Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

const meta = {
  title: 'UI/Sheet',
  component: FiltersSheet,
} satisfies Meta<typeof FiltersSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mobile: filtros num sheet inferior. */
export const MobileBottom: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', { name: 'Filtros' });
    await userEvent.click(trigger);
    const sheet = await screen.findByRole('dialog', { name: 'Filtros' });
    await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Música' }));
    await expect(within(sheet).getByRole('checkbox', { name: 'Música' })).toBeChecked();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await expect(trigger).toHaveFocus();
  },
};

/** Tablet: sheet lateral. */
export const TabletRight: Story = {
  args: { side: 'right' },
  globals: { viewport: { value: 'tablet768' } },
};
