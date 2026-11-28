import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, within } from 'storybook/test';
import { Button } from './button';
import { toast } from './sonner';

/** O `<Toaster />` já é montado pelo preview (como nos providers do app). */
function ToastTriggers() {
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        onClick={() =>
          toast.success('Adicionado ao carrinho', {
            description: 'Emerald Ape #042 · Edição 1/50',
            action: { label: 'Ver carrinho', onClick: () => {} },
          })
        }
      >
        Sucesso
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.error('Não foi possível atualizar os favoritos', {
            action: { label: 'Tentar novamente', onClick: () => {} },
          })
        }
      >
        Erro
      </Button>
      <Button variant="outline" onClick={() => toast.warning('O preço de Emerald Ape #042 mudou')}>
        Aviso
      </Button>
      <Button variant="outline" onClick={() => toast.info('Sua sessão expira em 5 minutos')}>
        Informação
      </Button>
    </div>
  );
}

const meta = {
  title: 'UI/Toast',
  component: ToastTriggers,
  parameters: {
    docs: {
      description: {
        component:
          'Sonner no tema Kurio. Cada tipo tem ícone próprio (estado não só por cor). Feedback de mutations também é anunciado pelo `LiveRegion`.',
      },
    },
  },
} satisfies Meta<typeof ToastTriggers>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Success: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Sucesso' }));
    await expect(await screen.findByText('Adicionado ao carrinho')).toBeInTheDocument();
    await expect(screen.getByRole('button', { name: 'Ver carrinho' })).toBeInTheDocument();
  },
};

export const Error: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Erro' }));
    await expect(
      await screen.findByText('Não foi possível atualizar os favoritos'),
    ).toBeInTheDocument();
  },
};
