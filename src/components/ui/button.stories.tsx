import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArrowRight, Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Button } from './button';

const meta = {
  title: 'UI/Button',
  component: Button,
  args: { children: 'EXPLORAR', onClick: fn() },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['default', 'outline', 'secondary', 'ghost', 'link', 'destructive'],
    },
    size: { control: 'inline-radio', options: ['sm', 'default', 'lg', 'icon'] },
    shape: { control: 'inline-radio', options: ['default', 'pill'] },
    loading: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Primário: Primary com texto Ink; hover Primary Light, pressed Primary Dark. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole('button', { name: 'EXPLORAR' });
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const Outline: Story = {
  args: {
    variant: 'outline',
    children: (
      <>
        <Heart /> Favoritar
      </>
    ),
  },
};

export const Ghost: Story = { args: { variant: 'ghost', children: 'Continuar explorando' } };

export const Link: Story = { args: { variant: 'link', children: 'Esqueceu a senha?' } };

export const Destructive: Story = {
  args: {
    variant: 'destructive',
    children: (
      <>
        <Trash2 /> Remover carteira
      </>
    ),
  },
};

/** Só ícone: precisa de `aria-label`. */
export const Icon: Story = {
  args: {
    variant: 'ghost',
    size: 'icon',
    'aria-label': 'Carrinho, 3 itens',
    children: <ShoppingBag />,
  },
};

export const Small: Story = { args: { size: 'sm', children: 'Aplicar' } };

/** Mobile: CTAs grandes e arredondados. */
export const LargePill: Story = { args: { size: 'lg', shape: 'pill', children: 'Comprar NFT' } };

export const WithIcon: Story = {
  args: {
    children: (
      <>
        EXPLORAR <ArrowRight />
      </>
    ),
  },
};

export const Disabled: Story = {
  args: { disabled: true, children: 'Conectar e finalizar' },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole('button');
    await expect(button).toBeDisabled();
    await userEvent.click(button, { pointerEventsCheck: 0 });
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

/** Durante o envio: spinner, `aria-busy`, mesma largura e nenhum clique extra. */
export const Loading: Story = {
  args: { loading: true, children: 'Confirmar compra' },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Confirmar compra' });
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await expect(button).toBeDisabled();
    await userEvent.click(button, { pointerEventsCheck: 0 });
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

/** Todas as variantes lado a lado, para comparação com o Figma. */
export const Gallery: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button>EXPLORAR</Button>
      <Button variant="outline">
        <Heart /> Favoritar
      </Button>
      <Button variant="secondary">Secundário</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="link">Esqueceu a senha?</Button>
      <Button variant="destructive">Remover</Button>
      <Button loading>Salvar</Button>
      <Button disabled>Desabilitado</Button>
      <Button size="lg" shape="pill">
        Comprar NFT
      </Button>
    </div>
  ),
};
