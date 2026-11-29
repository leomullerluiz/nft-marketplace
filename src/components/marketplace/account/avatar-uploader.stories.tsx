import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { storyNft } from '@/stories/fixtures/nfts';
import { AvatarUploader } from './avatar-uploader';

const meta = {
  title: 'Marketplace/Account/AvatarUploader',
  component: AvatarUploader,
  args: { src: storyNft.image.src, name: 'Ana Lima', onSelect: fn(), onRemove: fn() },
} satisfies Meta<typeof AvatarUploader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithImage: Story = {};

/** Sem foto: iniciais; "Remover foto" desabilitado. */
export const Empty: Story = { args: { src: null } };

export const Uploading: Story = { args: { uploading: true } };

/** GIF recusado no cliente, com a mensagem ligada ao campo. */
export const InvalidFile: Story = {
  args: { src: null },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText('Alterar foto');
    await userEvent.upload(input, new File(['gif'], 'x.gif', { type: 'image/gif' }), {
      applyAccept: false,
    });
    await expect(canvas.getByText('Use uma imagem PNG, JPG ou WebP')).toBeInTheDocument();
    await expect(args.onSelect).not.toHaveBeenCalled();
  },
};
