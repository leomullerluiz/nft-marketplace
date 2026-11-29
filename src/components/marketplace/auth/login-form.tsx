import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { LoginInputSchema, type LoginInput } from '@/contracts';
import { PasswordInput } from './password-input';
import { UNAVAILABLE_IN_DEMO } from './social-login-buttons';
import type { AuthSubmitResult } from './types';

export interface LoginFormProps {
  onSubmit: (values: LoginInput) => Promise<AuthSubmitResult>;
  /** Envio em andamento (botão em loading e desabilitado). */
  pending?: boolean;
  defaultValues?: Partial<LoginInput>;
}

/** Alerta no topo do formulário, focado ao aparecer (erro de credencial). */
export function FormAlert({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), [message]);
  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className="flex items-start gap-2 rounded-md border border-destructive bg-destructive/10 p-3 text-body text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive-text" />
      <span>{message}</span>
    </div>
  );
}

/** E-mail + senha. Valida ao sair do campo e no envio; erros da API vêm de `onSubmit`. */
export function LoginForm({ onSubmit, pending = false, defaultValues }: LoginFormProps) {
  const form = useForm<LoginInput>({
    resolver: zodResolver(LoginInputSchema),
    // Valida no envio e revalida a cada tecla: erro ao sair do campo empurrava o botão e o clique se perdia.
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { email: '', password: '', ...defaultValues },
  });
  const [formError, setFormError] = useState<string | null>(null);
  const forgotId = useId();
  const busy = pending || form.formState.isSubmitting;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    const result = await onSubmit(values);
    if (result.ok) return;
    const fields = Object.entries(result.fieldErrors ?? {}) as Array<
      [keyof LoginInput, string | undefined]
    >;
    let focused = false;
    for (const [field, message] of fields) {
      if (!message || !(field in values)) continue;
      form.setError(field, { message }, { shouldFocus: !focused });
      focused = true;
    }
    if (!focused) setFormError(result.message ?? 'Não foi possível entrar. Tente novamente.');
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={submit} className="grid gap-4" aria-label="Entrar">
        {formError && <FormAlert message={formError} />}
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>E-mail</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  aria-required="true"
                  placeholder="voce@exemplo.com"
                  {...field}
                />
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
                <PasswordInput autoComplete="current-password" aria-required="true" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="-mt-1 flex justify-end">
          {/* Fora do escopo: nunca simula envio de e-mail. */}
          <Button
            type="button"
            variant="link"
            size="sm"
            aria-disabled="true"
            aria-describedby={forgotId}
            onClick={(event) => event.preventDefault()}
          >
            Esqueceu a senha?
          </Button>
          <span id={forgotId} className="sr-only">
            {UNAVAILABLE_IN_DEMO}
          </span>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Entrar
        </Button>
      </form>
    </Form>
  );
}
