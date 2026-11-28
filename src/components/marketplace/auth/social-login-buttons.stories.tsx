import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { SocialLoginButtons } from './social-login-buttons';

const meta = {
  title: 'Marketplace/Auth/SocialLoginButtons',
  component: SocialLoginButtons,
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof SocialLoginButtons>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Fora do escopo: anunciados como indisponíveis, nunca simulam login. */
export const Unavailable: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const name of ['Google', 'Facebook']) {
      const button = canvas.getByRole('button', { name });
      await expect(button).toHaveAttribute('aria-disabled', 'true');
      await expect(button).toHaveAccessibleDescription(/indisponível nesta demonstração/i);
    }
  },
};
