import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { Button } from './button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog';

function RemoveWalletDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Remover carteira secundária</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remover carteira secundária?</DialogTitle>
          <DialogDescription>
            A carteira Reserva (nova.kurio.eth) deixa de aparecer no pagamento.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="ghost">Cancelar</Button>
          </DialogClose>
          <Button variant="destructive">Remover</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const meta = {
  title: 'UI/Dialog',
  component: RemoveWalletDialog,
  parameters: {
    docs: {
      description: {
        component: 'Overlay preto 60%, foco preso, Esc fecha e o foco volta ao botão que abriu.',
      },
    },
  },
} satisfies Meta<typeof RemoveWalletDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

/** Fluxo completo de foco: abrir, Tab preso dentro, Esc fecha, foco retorna. */
export const FocusManagement: Story = {
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', {
      name: 'Remover carteira secundária',
    });
    await userEvent.click(trigger);

    const dialog = await screen.findByRole('dialog', { name: 'Remover carteira secundária?' });
    await expect(dialog).toHaveAccessibleDescription(/nova\.kurio\.eth/);
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    // Tab várias vezes não sai do diálogo.
    for (let i = 0; i < 5; i += 1) await userEvent.tab();
    await expect(dialog.contains(document.activeElement)).toBe(true);
    await expect(within(dialog).getByRole('button', { name: 'Fechar' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await expect(trigger).toHaveFocus();
  },
};
