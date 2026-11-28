import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Circle } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  PASSWORD_REQUIREMENTS,
  RegisterFormSchema,
  type RegisterForm,
  type RegisterInput,
} from '@/contracts';
import { cn } from '@/lib/utils';
import { FormAlert } from './login-form';
import { PasswordInput } from './password-input';
import type { AuthSubmitResult } from './types';

export interface SignUpFormProps {
  /** Recebe o corpo da API (sem a confirmação de senha). */
  onSubmit: (values: RegisterInput) => Promise<AuthSubmitResult>;
  pending?: boolean;
  defaultValues?: Partial<RegisterForm>;
}

const FIELDS = ['username', 'email', 'password', 'confirmPassword'] as const;
type Field = (typeof FIELDS)[number];
const isField = (value: string): value is Field => (FIELDS as readonly string[]).includes(value);

/** Requisitos da senha em texto (não só cor), atualizados enquanto digita. */
function PasswordRequirements({ password }: { password: string }) {
  return (
    <ul aria-label="Requisitos da senha" className="grid gap-1 text-caption sm:grid-cols-2">
      {PASSWORD_REQUIREMENTS.map((requirement) => {
        const met = requirement.test(password);
        const Icon = met ? Check : Circle;
        return (
          <li
            key={requirement.id}
            className={cn(
              'flex items-center gap-1.5',
              met ? 'text-success' : 'text-muted-foreground',
            )}
          >
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            {requirement.label}
            <span className="sr-only">{met ? ' (atendido)' : ' (pendente)'}</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Nome de usuário, e-mail, senha e confirmação. Conflitos da API
 * (`EMAIL_TAKEN`, `USERNAME_TAKEN`) e `VALIDATION_ERROR` voltam por campo.
 */
export function SignUpForm({ onSubmit, pending = false, defaultValues }: SignUpFormProps) {
  const form = useForm<RegisterForm>({
    resolver: zodResolver(RegisterFormSchema),
    mode: 'onTouched',
    defaultValues: { username: '', email: '', password: '', confirmPassword: '', ...defaultValues },
  });
  const password = useWatch({ control: form.control, name: 'password' }) ?? '';
  const [formError, setFormError] = useState<string | null>(null);
  const busy = pending || form.formState.isSubmitting;

  const submit = form.handleSubmit(async ({ confirmPassword: _confirm, ...values }) => {
    setFormError(null);
    const result = await onSubmit(values);
    if (result.ok) return;
    let focused = false;
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (!message || !isField(field)) continue;
      form.setError(field, { message }, { shouldFocus: !focused });
      focused = true;
    }
    if (!focused)
      setFormError(result.message ?? 'Não foi possível criar a conta. Tente novamente.');
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={submit} className="grid gap-4" aria-label="Criar conta">
        {formError && <FormAlert message={formError} />}
        <FormField
          control={form.control}
          name="username"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Nome de usuário</FormLabel>
              <FormControl>
                <Input
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-required="true"
                  placeholder="ana_colecao"
                  {...field}
                />
              </FormControl>
              <FormDescription className="text-caption">
                De 3 a 20 letras minúsculas, números ou _.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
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
                <PasswordInput autoComplete="new-password" aria-required="true" {...field} />
              </FormControl>
              <FormDescription className="text-caption">
                Use ao menos 8 caracteres, com letra, número e símbolo.
              </FormDescription>
              <PasswordRequirements password={password} />
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Confirmar senha</FormLabel>
              <FormControl>
                <PasswordInput autoComplete="new-password" aria-required="true" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Criar conta
        </Button>
      </form>
    </Form>
  );
}
