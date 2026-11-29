import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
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
import { cn } from '@/lib/utils';
import { FormAlert } from '../auth/login-form';
import {
  CollectorProfileFormSchema,
  type CollectorProfileOutput,
  type CollectorProfileValues,
} from './account-schemas';
import { EnsInput } from './ens-input';
import type { AccountSubmitResult } from './types';

const FIELDS = ['displayName', 'username', 'email', 'ensName', 'walletNickname'] as const;
type Field = (typeof FIELDS)[number];
const isField = (value: string): value is Field => (FIELDS as readonly string[]).includes(value);

export interface CollectorProfileFormProps {
  /** Valores salvos (o ENS sem o sufixo `.eth`). */
  defaultValues: CollectorProfileValues;
  onSubmit: (values: CollectorProfileOutput) => Promise<AccountSubmitResult>;
  pending?: boolean;
  /** Alterações não salvas (para avisar antes de sair da página). */
  onDirtyChange?: (dirty: boolean) => void;
  className?: string;
}

/** "Perfil do colecionador": 2 colunas no desktop, 1 no mobile; "Salvar" só com alterações. */
export function CollectorProfileForm({
  defaultValues,
  onSubmit,
  pending = false,
  onDirtyChange,
  className,
}: CollectorProfileFormProps) {
  const form = useForm<CollectorProfileValues, unknown, CollectorProfileOutput>({
    resolver: zodResolver(CollectorProfileFormSchema),
    // Valida no envio e revalida a cada tecla: erro ao sair do campo empurrava o botão e o clique se perdia.
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const { isDirty, isSubmitting } = form.formState;

  useEffect(() => onDirtyChange?.(isDirty), [isDirty, onDirtyChange]);

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    const result = await onSubmit(values);
    if (result.ok) {
      // Os valores salvos passam a ser o novo "sem alterações".
      form.reset(form.getValues());
      return;
    }
    let focused = false;
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (!message || !isField(field)) continue;
      form.setError(field, { message }, { shouldFocus: !focused });
      focused = true;
    }
    if (!focused) setFormError(result.message ?? 'Não foi possível salvar. Tente novamente.');
  });

  const text = (
    name: Exclude<Field, 'ensName'>,
    label: string,
    props: React.ComponentProps<typeof Input> = {},
    description?: string,
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel required>{label}</FormLabel>
          <FormControl>
            <Input aria-required="true" {...props} {...field} />
          </FormControl>
          {description && <FormDescription className="text-caption">{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={submit}
        aria-label="Perfil do colecionador"
        className={cn('grid gap-6', className)}
      >
        {formError && <FormAlert message={formError} />}
        <div className="grid gap-6 lg:grid-cols-2">
          {text('displayName', 'Nome de exibição', { autoComplete: 'name' })}
          {text(
            'username',
            'Nome de usuário',
            { autoComplete: 'username', autoCapitalize: 'none', spellCheck: false },
            'De 3 a 20 letras minúsculas, números ou _.',
          )}
          {text('email', 'E-mail', { type: 'email', autoComplete: 'email', inputMode: 'email' })}
          <FormField
            control={form.control}
            name="ensName"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Nome ENS</FormLabel>
                <FormControl>
                  <EnsInput aria-required="true" {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {text('walletNickname', 'Apelido da carteira')}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!isDirty} loading={pending || isSubmitting}>
            Salvar
          </Button>
          {!isDirty && (
            <p className="text-caption text-muted-foreground">Nenhuma alteração para salvar.</p>
          )}
        </div>
      </form>
    </Form>
  );
}
