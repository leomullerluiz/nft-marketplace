import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { announce } from '@/lib/announce';
import { Button } from './button';
import { Spinner } from './spinner';
import { VisuallyHidden } from './visually-hidden';

function FeedbackDemo() {
  return (
    <div className="flex flex-col items-start gap-6">
      <div className="flex items-center gap-3 text-body">
        <Spinner /> Spinner decorativo (dentro de botões)
      </div>
      <Spinner label="Verificando seu pedido…" />
      <p className="text-body">
        1.99 ETH <VisuallyHidden>preço anterior: 2.29 ETH</VisuallyHidden>
        <s aria-hidden="true" className="ml-2 text-muted-foreground">
          2.29 ETH
        </s>
      </p>
      <div className="flex gap-3">
        <Button onClick={() => announce('Emerald Ape #042 adicionado aos favoritos')}>
          Anúncio educado
        </Button>
        <Button variant="outline" onClick={() => announce('Pagamento recusado', 'assertive')}>
          Anúncio urgente
        </Button>
      </div>
    </div>
  );
}

const meta = {
  title: 'UI/Feedback',
  component: FeedbackDemo,
  parameters: {
    docs: {
      description: {
        component:
          '`Spinner`, `VisuallyHidden` e `LiveRegion`. O `LiveRegion` é montado uma vez nos providers; facades chamam `announce(mensagem, "polite" | "assertive")` após mutations e eventos de tempo real.',
      },
    },
  },
} satisfies Meta<typeof FeedbackDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Anúncios chegam às regiões `aria-live` globais. */
export const Announcements: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Anúncio educado' }));
    await waitFor(() =>
      expect(
        screen
          .getAllByRole('status')
          .some((el) => el.textContent?.includes('adicionado aos favoritos')),
      ).toBe(true),
    );

    await userEvent.click(canvas.getByRole('button', { name: 'Anúncio urgente' }));
    await waitFor(() =>
      expect(
        screen.getAllByRole('alert').some((el) => el.textContent?.includes('Pagamento recusado')),
      ).toBe(true),
    );
  },
};
