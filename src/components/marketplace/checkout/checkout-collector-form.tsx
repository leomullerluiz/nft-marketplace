import { useId, type FormEvent } from 'react';
import { useFormState, useWatch, type UseFormReturn } from 'react-hook-form';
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
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  NETWORK_LABELS,
  type CollectorFormOutput,
  type CollectorFormValues,
  type Network,
} from '@/contracts';
import { cn } from '@/lib/utils';
import { EnsInput } from '../account/ens-input';

export const NOTE_MAX = 280;

type FormApi = UseFormReturn<CollectorFormValues, unknown, CollectorFormOutput>;

const FIELD_LABELS: Record<keyof CollectorFormValues, string> = {
  displayName: 'Nome de exibição',
  username: 'Nome de usuário',
  email: 'E-mail',
  ensName: 'Nome ENS',
  referralCode: 'Código de indicação',
  note: 'Observação do colecionador',
};

/**
 * Formulário longo: depois de tentar enviar, o topo lista o que corrigir; cada
 * item leva ao campo (SPEC-19). O foco já vai sozinho para o primeiro erro.
 */
function ErrorSummary({ form }: { form: FormApi }) {
  const { errors, isSubmitted } = useFormState({ control: form.control });
  const fields = (Object.keys(FIELD_LABELS) as (keyof CollectorFormValues)[]).filter(
    (name) => errors[name],
  );
  if (!isSubmitted || fields.length === 0) return null;
  return (
    <div
      role="alert"
      className="grid gap-2 rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-body lg:col-span-2"
    >
      <p className="font-bold">
        {fields.length === 1 ? 'Corrija 1 campo' : `Corrija ${fields.length} campos`} para
        continuar:
      </p>
      <ul className="grid gap-1">
        {fields.map((name) => (
          <li key={name}>
            <Button
              type="button"
              variant="link"
              className="h-auto whitespace-normal p-0 text-left text-destructive-text"
              onClick={() => form.setFocus(name)}
            >
              {FIELD_LABELS[name]}: {errors[name]?.message}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

type TextField = 'displayName' | 'username' | 'email' | 'referralCode';

export interface CheckoutCollectorFormProps {
  /** Formulário da facade do pagamento (validação e rascunho ficam lá). */
  form: FormApi;
  onSubmit: () => void;
  network: Network;
  networks: readonly Network[];
  onNetworkChange: (network: Network) => void;
  /** Endereço da carteira escolhida (somente leitura). */
  walletAddress: string | null;
  /** "Trocar carteira": leva à escolha de carteira. */
  onChangeWallet?: () => void;
  disabled?: boolean;
  className?: string;
}

/**
 * "Perfil do colecionador" do pagamento: dados que vão com o pedido. Rede e
 * endereço vêm da carteira escolhida; ENS, indicação e observação são opcionais.
 */
export function CheckoutCollectorForm({
  form,
  onSubmit,
  network,
  networks,
  onNetworkChange,
  walletAddress,
  onChangeWallet,
  disabled = false,
  className,
}: CheckoutCollectorFormProps) {
  const ids = { network: useId(), address: useId(), addressHint: useId(), noteCount: useId() };
  const note = useWatch({ control: form.control, name: 'note' }) ?? '';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  const text = (
    name: TextField,
    label: string,
    {
      required = true,
      description,
      ...props
    }: React.ComponentProps<typeof Input> & {
      description?: string;
    } = {},
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel required={required}>{label}</FormLabel>
          <FormControl>
            <Input
              aria-required={required || undefined}
              disabled={disabled}
              {...props}
              {...field}
            />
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
        className={cn('grid gap-6 lg:grid-cols-2', className)}
      >
        <ErrorSummary form={form} />
        {text('displayName', 'Nome de exibição', { autoComplete: 'name' })}
        {text('username', 'Nome de usuário', {
          autoComplete: 'username',
          autoCapitalize: 'none',
          spellCheck: false,
        })}
        {text('email', 'E-mail', { type: 'email', autoComplete: 'email', inputMode: 'email' })}

        <div className="grid content-start gap-2">
          <Label htmlFor={ids.network} required>
            Rede
          </Label>
          <Select
            value={network}
            onValueChange={(value) => onNetworkChange(value as Network)}
            disabled={disabled || networks.length === 0}
          >
            <SelectTrigger id={ids.network} aria-required="true">
              <SelectValue placeholder="Escolha a carteira primeiro" />
            </SelectTrigger>
            <SelectContent>
              {networks.map((value) => (
                <SelectItem key={value} value={value}>
                  {NETWORK_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid content-start gap-2 lg:col-span-2">
          <Label htmlFor={ids.address} required>
            Endereço da carteira
          </Label>
          <div className="flex gap-2">
            <Input
              id={ids.address}
              readOnly
              aria-required="true"
              aria-describedby={ids.addressHint}
              value={walletAddress ?? ''}
              placeholder="Escolha uma carteira"
              className="font-mono text-caption"
            />
            {onChangeWallet && (
              <Button type="button" variant="outline" onClick={onChangeWallet} disabled={disabled}>
                Trocar carteira
              </Button>
            )}
          </div>
          <p id={ids.addressHint} className="text-caption text-muted-foreground">
            Preenchido pela carteira escolhida em “Carteira e rede”.
          </p>
        </div>

        <FormField
          control={form.control}
          name="ensName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nome ENS (opcional)</FormLabel>
              <FormControl>
                <EnsInput disabled={disabled} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {text('referralCode', 'Código de indicação (opcional)', {
          required: false,
          autoCapitalize: 'characters',
        })}

        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem className="lg:col-span-2">
              <FormLabel>Observação do colecionador (opcional)</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  maxLength={NOTE_MAX}
                  disabled={disabled}
                  aria-describedby={ids.noteCount}
                  {...field}
                />
              </FormControl>
              <p id={ids.noteCount} className="text-caption text-muted-foreground">
                {note.length}/{NOTE_MAX} caracteres
              </p>
              <FormMessage />
            </FormItem>
          )}
        />
        {/* Enter num campo abre a revisão, como o botão "Revisar pedido". */}
        <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
      </form>
    </Form>
  );
}
