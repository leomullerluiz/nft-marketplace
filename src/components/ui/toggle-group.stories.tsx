import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { ToggleGroup, ToggleGroupItem } from './toggle-group';

function EditionToggle({ soldOut = [] as string[] }) {
  const editions = [
    ['1-1', '1/1'],
    ['1-10', '1/10'],
    ['1-50', '1/50'],
    ['open', 'ABERTA'],
  ] as const;
  return (
    <ToggleGroup type="single" variant="outline" defaultValue="1-50" aria-label="Edição">
      {editions.map(([value, label]) => (
        <ToggleGroupItem key={value} value={value} soldOut={soldOut.includes(value)}>
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

const meta = {
  title: 'UI/ToggleGroup',
  component: EditionToggle,
} satisfies Meta<typeof EditionToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Seletor de edição do detalhe: ativa com contorno Primary. */
export const Default: Story = {};

/** Esgotada: desabilitada, riscada e com o texto "Esgotada". */
export const SoldOutEdition: Story = {
  args: { soldOut: ['1-10'] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const soldOut = canvas.getByRole('radio', { name: /1\/10/ });
    await expect(soldOut).toBeDisabled();
    await expect(soldOut).toHaveTextContent('Esgotada');

    canvas.getByRole('radio', { name: '1/1' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('radio', { name: '1/50' })).toHaveFocus();
  },
};
