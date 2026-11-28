import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar, AvatarFallback, AvatarImage } from './avatar';

function ProfileAvatar({ src, size = 'size-16' }: { src?: string; size?: string }) {
  return (
    <Avatar className={size}>
      {src && <AvatarImage src={src} alt="Foto de perfil de Ana Lima" />}
      <AvatarFallback className="bg-muted text-body font-bold text-foreground">AL</AvatarFallback>
    </Avatar>
  );
}

const meta = {
  title: 'UI/Avatar',
  component: ProfileAvatar,
} satisfies Meta<typeof ProfileAvatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithImage: Story = { args: { src: '/placeholder.svg' } };

/** Sem imagem: iniciais do colecionador. */
export const Fallback: Story = {};

export const Small: Story = { args: { size: 'size-8' } };
