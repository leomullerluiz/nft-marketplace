import type { Meta, StoryObj } from '@storybook/react-vite';
import { Label } from '@/components/ui/label';
import { EnsInput } from './ens-input';

const meta = {
  title: 'Marketplace/Account/EnsInput',
  component: EnsInput,
  render: (args) => (
    <div className="grid max-w-sm gap-2">
      <Label htmlFor="ens">Nome ENS</Label>
      <EnsInput id="ens" {...args} />
    </div>
  ),
  args: { defaultValue: 'ana.kurio' },
} satisfies Meta<typeof EnsInput>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Sufixo `.eth` fixo ao lado (comentário #18 do Figma); o usuário digita só o nome. */
export const Default: Story = {};
export const Invalid: Story = { args: { defaultValue: 'ana_kurio', 'aria-invalid': true } };
