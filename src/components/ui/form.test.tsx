import { zodResolver } from '@hookform/resolvers/zod';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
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
});

function EmailForm() {
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });
  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(() => {})}>
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>E-mail</FormLabel>
              <FormControl>
                <Input type="email" aria-required="true" {...field} />
              </FormControl>
              <FormDescription>Usado para entrar na sua conta.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Entrar</Button>
      </form>
    </Form>
  );
}

describe('Form + Input + Label + FormMessage', () => {
  it('sem erro: campo válido e descrição associada', () => {
    render(<EmailForm />);
    const input = screen.getByRole('textbox', { name: 'E-mail' });
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAccessibleDescription('Usado para entrar na sua conta.');
  });

  it('com erro: mensagem associada ao campo, marcada como inválida e com ícone', async () => {
    render(<EmailForm />);
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    const input = screen.getByRole('textbox', { name: 'E-mail' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      'Usado para entrar na sua conta. Informe um e-mail válido',
    );

    const message = screen.getByText('Informe um e-mail válido').closest('p')!;
    expect(message).toHaveClass('text-destructive-text');
    expect(message.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('rótulo em erro usa a cor de texto acessível', async () => {
    render(<EmailForm />);
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('E-mail').closest('label')).toHaveClass('text-destructive-text');
  });

  it('não tem violações de acessibilidade, com e sem erro', async () => {
    const { container } = render(<EmailForm />);
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await axe(container)).toHaveNoViolations();
  });
});
