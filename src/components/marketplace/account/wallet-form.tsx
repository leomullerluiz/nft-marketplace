import { zodResolver } from '@hookform/resolvers/zod';
import { ClipboardPaste } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  EVM_NETWORKS,
  NETWORK_LABELS,
  PROVIDER_NETWORKS,
  UpsertWalletInputSchema,
  WALLET_PROVIDER_LABELS,
  WalletProviderSchema,
} from '@/contracts';
import { cn } from '@/lib/utils';
import { FormAlert } from '../auth/login-form';
import { ProviderMark } from '../shared/provider-mark';
import type { WalletFormOutput, WalletFormValues } from './account-schemas';
import { EnsInput } from './ens-input';
import type { AccountSubmitResult } from './types';

const FIELDS = ['label', 'provider', 'network', 'address', 'ensName'] as const;
type Field = (typeof FIELDS)[number];
const isField = (value: string): value is Field => (FIELDS as readonly string[]).includes(value);

const EMPTY: WalletFormValues = {
  label: '',
  provider: 'metamask',
  network: 'ethereum',
  address: '',
  ensName: '',
};

const validate = zodResolver(UpsertWalletInputSchema);

/** ENS é opcional: vazio vira `null` antes de validar (o schema rejeitaria ""). */
const walletResolver: Resolver<WalletFormValues, unknown, WalletFormOutput> = (
  values,
  context,
  options,
) =>
  validate(
    { ...values, ensName: values.ensName?.trim() || null },
    context,
    options as never,
  ) as ReturnType<Resolver<WalletFormValues, unknown, WalletFormOutput>>;

export interface WalletFormProps {
  /** Carteira atual (edição) — ENS sem o sufixo `.eth`. */
  defaultValues?: Partial<WalletFormValues>;
  onSubmit: (values: WalletFormOutput) => Promise<AccountSubmitResult>;
  pending?: boolean;
  submitLabel?: string;
  onCancel?: () => void;
  /** Prefixo dos ids (duas carteiras na mesma tela). */
  className?: string;
}

/**
 * Apelido, tipo de carteira, rede, endereço (com "Colar") e ENS opcional. A
 * rede só oferece o que o provedor aceita; ENS só em Ethereum/Polygon.
 */
export function WalletForm({
  defaultValues,
  onSubmit,
  pending = false,
  submitLabel = 'Salvar carteira',
  onCancel,
  className,
}: WalletFormProps) {
  const form = useForm<WalletFormValues, unknown, WalletFormOutput>({
    resolver: walletResolver,
    // Valida no envio e depois a cada tecla. Validar ao sair do campo mostrava o erro
    // no instante do toque em "Salvar", empurrando o botão: o toque não enviava (mobile).
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { ...EMPTY, ...defaultValues },
  });
  const [formError, setFormError] = useState<string | null>(null);
  const provider = useWatch({ control: form.control, name: 'provider' });
  const network = useWatch({ control: form.control, name: 'network' });
  const networks = PROVIDER_NETWORKS[provider];
  const evm = EVM_NETWORKS.has(network);

  // Provedor novo sem a rede escolhida: troca para a primeira aceita.
  useEffect(() => {
    if (!networks.includes(network)) form.setValue('network', networks[0]!, { shouldDirty: true });
  }, [networks, network, form]);
  // Solana não tem ENS.
  useEffect(() => {
    if (!evm) form.setValue('ensName', '', { shouldDirty: true });
  }, [evm, form]);

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    const result = await onSubmit(values);
    if (result.ok) {
      form.reset(form.getValues());
      return;
    }
    let focused = false;
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (!message || !isField(field)) continue;
      form.setError(field, { message }, { shouldFocus: !focused });
      focused = true;
    }
    if (!focused) setFormError(result.message ?? 'Não foi possível salvar a carteira.');
  });

  const paste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) form.setValue('address', text, { shouldDirty: true, shouldValidate: true });
    } catch {
      form.setFocus('address');
    }
  };

  return (
    <Form {...form}>
      <form noValidate onSubmit={submit} className={cn('grid gap-6', className)}>
        {formError && <FormAlert message={formError} />}
        <div className="grid gap-6 lg:grid-cols-2">
          <FormField
            control={form.control}
            name="label"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Apelido</FormLabel>
                <FormControl>
                  <Input aria-required="true" placeholder="Ex.: Principal" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="provider"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Tipo de carteira</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger aria-required="true" onBlur={field.onBlur}>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {WalletProviderSchema.options.map((value) => (
                      <SelectItem key={value} value={value}>
                        <span className="flex items-center gap-2">
                          <ProviderMark provider={value} className="size-5 text-tiny" />
                          {WALLET_PROVIDER_LABELS[value]}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="network"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Rede</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger aria-required="true" onBlur={field.onBlur}>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {networks.map((value) => (
                      <SelectItem key={value} value={value}>
                        {NETWORK_LABELS[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription className="text-caption">
                  {provider === 'walletconnect'
                    ? 'WalletConnect aceita Ethereum, Polygon e Solana.'
                    : `${WALLET_PROVIDER_LABELS[provider]} aceita Ethereum e Polygon.`}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="address"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Endereço da carteira</FormLabel>
                <FormControl>
                  <Input
                    aria-required="true"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={evm ? 'Endereço 0x da carteira' : 'Endereço Solana da carteira'}
                    className="font-mono"
                    endAdornment={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label="Colar endereço"
                        onClick={() => void paste()}
                      >
                        <ClipboardPaste />
                      </Button>
                    }
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="ensName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nome ENS (opcional)</FormLabel>
                <FormControl>
                  <EnsInput
                    {...field}
                    value={field.value ?? ''}
                    disabled={!evm}
                    placeholder={evm ? 'Ex.: nova.kurio' : 'Indisponível em Solana'}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={pending || form.formState.isSubmitting}>
            {submitLabel}
          </Button>
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancelar
            </Button>
          )}
        </div>
      </form>
    </Form>
  );
}
