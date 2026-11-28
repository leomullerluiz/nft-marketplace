import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Checkbox } from './checkbox';
import { Label } from './label';

function SameAsPrimary(props: { defaultChecked?: boolean; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id="igual" {...props} />
      <Label htmlFor="igual">Igual à carteira principal</Label>
    </div>
  );
}

const meta = {
  title: 'UI/Checkbox',
  component: SameAsPrimary,
  parameters: {
    docs: {
      description: {
        component:
          '"Igual à carteira principal" é desenhado como rádio no Figma; virou checkbox por ser uma opção binária (desvio documentado).',
      },
    },
  },
} satisfies Meta<typeof SameAsPrimary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {};

export const Checked: Story = { args: { defaultChecked: true } };

export const Disabled: Story = { args: { disabled: true } };

export const Toggle: Story = {
  play: async ({ canvasElement }) => {
    const checkbox = within(canvasElement).getByRole('checkbox', {
      name: 'Igual à carteira principal',
    });
    await expect(checkbox).not.toBeChecked();
    await userEvent.click(checkbox);
    await expect(checkbox).toBeChecked();
    await userEvent.keyboard(' ');
    await expect(checkbox).not.toBeChecked();
  },
};
