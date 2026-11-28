import { z } from 'zod';
import { IdSchema, IsoDateSchema, NetworkSchema, type Network } from './common';
import { EnsNameSchema, EvmAddressSchema, SolanaAddressSchema } from './fields';

export const WalletProviderSchema = z.enum(['metamask', 'coinbase', 'walletconnect']);
export type WalletProvider = z.infer<typeof WalletProviderSchema>;

export const WALLET_PROVIDER_LABELS: Record<WalletProvider, string> = {
  metamask: 'MetaMask',
  coinbase: 'Coinbase Wallet',
  walletconnect: 'WalletConnect',
};

/**
 * Redes aceitas por provedor (regra simulada). Solana só via WalletConnect,
 * que é o único que conecta carteiras fora do ecossistema EVM.
 */
export const PROVIDER_NETWORKS: Record<WalletProvider, readonly Network[]> = {
  metamask: ['ethereum', 'polygon'],
  coinbase: ['ethereum', 'polygon'],
  walletconnect: ['ethereum', 'polygon', 'solana'],
};

export const EVM_NETWORKS: ReadonlySet<Network> = new Set(['ethereum', 'polygon']);

export const WalletSlotSchema = z.enum(['primary', 'secondary']);
export type WalletSlot = z.infer<typeof WalletSlotSchema>;

export const WalletSchema = z.object({
  id: IdSchema,
  slot: WalletSlotSchema,
  label: z.string().min(1),
  provider: WalletProviderSchema,
  address: z.string().min(1),
  network: NetworkSchema,
  ensName: z.string().min(1).nullable(),
  /** Só na secundária: espelha a principal. */
  sameAsPrimary: z.boolean(),
  updatedAt: IsoDateSchema,
});
export type Wallet = z.infer<typeof WalletSchema>;

/** `GET /me/wallets`. */
export const WalletsResponseSchema = z.object({
  primary: WalletSchema.nullable(),
  secondary: WalletSchema.nullable(),
});
export type WalletsResponse = z.infer<typeof WalletsResponseSchema>;

/**
 * Formulário/corpo de carteira. O formato do endereço depende da rede
 * (0x para EVM, base58 para Solana) e ENS só existe em redes EVM.
 */
export const UpsertWalletInputSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(2, 'O apelido precisa ter ao menos 2 caracteres')
      .max(30, 'O apelido pode ter no máximo 30 caracteres'),
    provider: WalletProviderSchema,
    network: NetworkSchema,
    address: z.string().trim().min(1, 'Informe o endereço da carteira'),
    ensName: EnsNameSchema.nullable().optional(),
  })
  .superRefine((wallet, ctx) => {
    if (!PROVIDER_NETWORKS[wallet.provider].includes(wallet.network)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Esta carteira não suporta a rede escolhida',
        path: ['network'],
      });
    }
    const addressSchema = EVM_NETWORKS.has(wallet.network) ? EvmAddressSchema : SolanaAddressSchema;
    const address = addressSchema.safeParse(wallet.address);
    if (!address.success) {
      ctx.addIssue({
        code: 'custom',
        message: address.error.issues[0]?.message ?? 'Endereço inválido',
        path: ['address'],
      });
    }
    if (wallet.ensName && !EVM_NETWORKS.has(wallet.network)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Nome ENS só existe em redes Ethereum e Polygon',
        path: ['ensName'],
      });
    }
  });
export type UpsertWalletInput = z.infer<typeof UpsertWalletInputSchema>;

/** Corpo de `PUT /me/wallets/secondary`: dados próprios ou "igual à principal". */
export const UpsertSecondaryWalletInputSchema = z.union([
  z.object({ sameAsPrimary: z.literal(true) }),
  UpsertWalletInputSchema,
]);
export type UpsertSecondaryWalletInput = z.infer<typeof UpsertSecondaryWalletInputSchema>;

/** Corpo de `POST /me/wallets/:id/connect` (conexão simulada). */
export const ConnectWalletInputSchema = z.object({ network: NetworkSchema });
export type ConnectWalletInput = z.infer<typeof ConnectWalletInputSchema>;

export const WalletConnectionSchema = z.object({
  walletId: IdSchema,
  network: NetworkSchema,
  status: z.literal('connected'),
  connectedAt: IsoDateSchema,
});
export type WalletConnection = z.infer<typeof WalletConnectionSchema>;
