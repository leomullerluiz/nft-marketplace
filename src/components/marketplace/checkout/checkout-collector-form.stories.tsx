import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import {
  CollectorFormSchema,
  EMPTY_COLLECTOR_FORM,
  type CollectorFormOutput,
  type CollectorFormValues,
} from '@/contracts';
import { CheckoutCollectorForm } from './checkout-collector-form';

const PREFILLED: CollectorFormValues = {
  ...EMPTY_COLLECTOR_FORM,
  displayName: 'Ana Lima',
  username: 'ana',
  email: 'ana@kurio.dev',
  ensName: 'ana.kurio',
};

interface StoryArgs {
  values: CollectorFormValues;
  /** Valida ao montar (mostra os erros). */
  validate?: boolean;
  onSubmit: () => void;
}

function Render({ values, validate = false, onSubmit }: StoryArgs) {
  const form = useForm<CollectorFormValues, unknown, CollectorFormOutput>({
    resolver: zodResolver(CollectorFormSchema),
    defaultValues: values,
  });
  useEffect(() => {
    if (validate) void form.trigger();
  }, [validate, form]);
  return (
    <CheckoutCollectorForm
      form={form}
      onSubmit={() => void form.handleSubmit(onSubmit)()}
      network="ethereum"
      networks={['ethereum', 'polygon']}
      onNetworkChange={fn()}
      walletAddress="0xA91F3b5C7d9E0f1A2b3C4d5E6f7A8b9C0d1EE82C"
      onChangeWallet={fn()}
    />
  );
}

/** "Perfil do colecionador" do pagamento: dados que vão com o pedido. */
const meta = {
  title: 'Marketplace/Checkout/CheckoutCollectorForm',
  component: Render,
  globals: { viewport: { value: 'desktop1440' } },
  decorators: [(Story) => <div className="max-w-3xl">{Story()}</div>],
  args: { values: EMPTY_COLLECTOR_FORM, onSubmit: fn() },
} satisfies Meta<typeof Render>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Pré-preenchido com o perfil; Enter num campo de texto envia (no textarea, quebra linha). */
export const Prefilled: Story = {
  args: { values: PREFILLED },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText(/^Nome de exibição/)).toHaveValue('Ana Lima');
    await userEvent.type(canvas.getByLabelText(/^Observação/), 'Presente');
    await expect(canvas.getByText('8/280 caracteres')).toBeVisible();
    await userEvent.type(canvas.getByLabelText(/^Código de indicação/), 'AMIGO{Enter}');
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalled());
  },
};

/** Obrigatórios vazios: mensagem ligada a cada campo. */
export const Errors: Story = {
  args: { values: { ...EMPTY_COLLECTOR_FORM, email: 'ana@' }, validate: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() =>
      expect(canvas.getByLabelText(/^E-mail/)).toHaveAccessibleDescription(
        'Informe um e-mail válido',
      ),
    );
    await expect(canvas.getByLabelText(/^Nome de exibição/)).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  },
};

export const Mobile: Story = {
  args: { values: PREFILLED },
  globals: { viewport: { value: 'mobile390' } },
};
