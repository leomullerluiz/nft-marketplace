import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  ChangePasswordFormSchema,
  type ChangePasswordForm,
  type ChangePasswordInput,
} from '@/contracts';
import { FormAlert } from '../auth/login-form';
import { PasswordInput } from '../auth/password-input';
import { PasswordRequirements } from '../auth/password-requirements';
import type { AccountSubmitResult } from './types';

const FIELDS = ['currentPassword', 'newPassword', 'confirmNewPassword'] as const;
type Field = (typeof FIELDS)[number];
const isField = (value: string): value is Field => (FIELDS as readonly string[]).includes(value);

export interface PasswordChangeFormProps {
  onSubmit: (values: ChangePasswordInput) => Promise<AccountSubmitResult>;
  pending?: boolean;
}

const EMPTY: ChangePasswordForm = { currentPassword: '', newPassword: '', confirmNewPassword: '' };

/** "Alterar senha": formulário próprio; limpa os campos após o sucesso. */
export function PasswordChangeForm({ onSubmit, pending = false }: PasswordChangeFormProps) {
  const form = useForm<ChangePasswordForm>({
    resolver: zodResolver(ChangePasswordFormSchema),
    // Valida no envio e revalida a cada tecla: erro ao sair do campo empurrava o botão e o clique se perdia.
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: EMPTY,
  });
  const newPassword = useWatch({ control: form.control, name: 'newPassword' }) ?? '';
  const [formError, setFormError] = useState<string | null>(null);

  const submit = form.handleSubmit(async ({ currentPassword, newPassword: next }) => {
    setFormError(null);
    const result = await onSubmit({ currentPassword, newPassword: next });
    if (result.ok) {
      form.reset(EMPTY);
      return;
    }
    let focused = false;
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (!message || !isField(field)) continue;
      form.setError(field, { message }, { shouldFocus: !focused });
      focused = true;
    }
    if (!focused) setFormError(result.message ?? 'Não foi possível alterar a senha.');
  });

  const passwordField = (name: Field, label: string, autoComplete: string) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel required>{label}</FormLabel>
          <FormControl>
            <PasswordInput autoComplete={autoComplete} aria-required="true" {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Form {...form}>
      <form noValidate onSubmit={submit} aria-label="Alterar senha" className="grid gap-6">
        {formError && <FormAlert message={formError} />}
        <div className="grid gap-6 lg:grid-cols-2">
          {passwordField('currentPassword', 'Senha atual', 'current-password')}
          <div className="hidden lg:block" />
          <div className="grid gap-2">
            {passwordField('newPassword', 'Nova senha', 'new-password')}
            <PasswordRequirements password={newPassword} />
          </div>
          {passwordField('confirmNewPassword', 'Confirmar nova senha', 'new-password')}
        </div>
        <div>
          <Button type="submit" variant="outline" loading={pending || form.formState.isSubmitting}>
            Alterar senha
          </Button>
        </div>
      </form>
    </Form>
  );
}
