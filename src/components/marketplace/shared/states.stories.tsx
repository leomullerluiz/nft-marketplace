import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { AddressText } from './address-text';
import { EmptyState, ErrorState } from './states';

const meta = {
  title: 'Marketplace/Shared/EmptyState',
  component: EmptyState,
  args: {
    title: 'Você ainda não adicionou uma carteira secundária.',
    description: 'Ela fica como alternativa no pagamento.',
    action: { label: 'Adicionar', onClick: fn() },
  },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Error: StoryObj<typeof ErrorState> = {
  render: () => (
    <ErrorState
      title="Não foi possível carregar as carteiras"
      description="Algo deu errado do nosso lado."
      onRetry={fn()}
    />
  ),
};

/** Endereço truncado no meio, completo no `title` e no copiar. */
export const Address: StoryObj<typeof AddressText> = {
  render: () => <AddressText address="0xA91F3b5C7d9E0f1A2b3C4d5E6f7A8b9C0d1EE82C" />,
};
