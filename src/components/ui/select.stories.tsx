import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, within } from 'storybook/test';
import { Label } from './label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';

function NetworkSelect(props: { defaultValue?: string; disabled?: boolean }) {
  return (
    <div className="grid max-w-xs gap-2">
      <Label htmlFor="rede" required>
        Rede
      </Label>
      <Select {...props}>
        <SelectTrigger id="rede" aria-required="true">
          <SelectValue placeholder="Selecione a rede" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ethereum">Ethereum</SelectItem>
          <SelectItem value="polygon">Polygon</SelectItem>
          <SelectItem value="solana">Solana</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

const meta = {
  title: 'UI/Select',
  component: NetworkSelect,
} satisfies Meta<typeof NetworkSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Placeholder: Story = {};

export const Selected: Story = { args: { defaultValue: 'polygon' } };

export const Disabled: Story = { args: { disabled: true, defaultValue: 'ethereum' } };

/** Abre pelo teclado e escolhe uma opção (conteúdo em portal). */
export const KeyboardSelection: Story = {
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('combobox', { name: 'Rede' });
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    const option = await screen.findByRole('option', { name: 'Polygon' });
    await userEvent.click(option);
    await expect(trigger).toHaveTextContent('Polygon');
  },
};
