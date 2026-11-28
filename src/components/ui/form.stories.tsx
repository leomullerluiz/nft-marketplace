import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useForm } from 'react-hook-form';
import { expect, fn, userEvent, within } from 'storybook/test';
import { z } from 'zod';
import { Button } from './button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from './form';
import { Input } from './input';

const schema = z.object({
  email: z.email('Informe um e-mail válido'),
  password: z.string().min(8, 'A senha precisa ter ao menos 8 caracteres'),
});

type Values = z.infer<typeof schema>;

function LoginExample({ onSubmit }: { onSubmit: (values: Values) => void }) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid max-w-sm gap-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>E-mail</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" aria-required="true" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Senha</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="current-password"
                  aria-required="true"
                  {...field}
                />
              </FormControl>
              <FormDescription>Mínimo de 8 caracteres.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Entrar</Button>
      </form>
    </Form>
  );
}

const meta = {
  title: 'UI/Form',
  component: LoginExample,
  args: { onSubmit: fn() },
  parameters: {
    docs: {
      description: {
        component:
          'shadcn `Form` + react-hook-form + zod. Erros ligados ao campo por `aria-describedby`, `aria-invalid` no campo e ícone na mensagem (estado não só por cor).',
      },
    },
  },
} satisfies Meta<typeof LoginExample>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Envio vazio: mensagens associadas e foco no primeiro campo inválido. */
export const ValidationErrors: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Entrar' }));

    const email = canvas.getByRole('textbox', { name: 'E-mail' });
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAccessibleDescription('Informe um e-mail válido');
    await expect(email).toHaveFocus();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const ValidSubmit: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole('textbox', { name: 'E-mail' }), 'ana@kurio.dev');
    await userEvent.type(canvas.getByLabelText(/Senha/), 'Kurio@2026');
    await userEvent.click(canvas.getByRole('button', { name: 'Entrar' }));
    await expect(args.onSubmit).toHaveBeenCalledWith(
      { email: 'ana@kurio.dev', password: 'Kurio@2026' },
      expect.anything(),
    );
  },
};
