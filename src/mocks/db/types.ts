/**
 * Registros do banco simulado. Usam os tipos dos contratos onde o dado é
 * público e acrescentam o que só o servidor conhece (hash de senha, dono do
 * carrinho, chave de idempotência, agenda do pagamento).
 */
import type {
  EditionId,
  EthString,
  IsoDate,
  Network,
  NftDetail,
  Order,
  Quote,
  Wallet,
} from '@/contracts';

export interface UserRecord {
  id: string;
  username: string;
  displayName: string;
  email: string;
  password: { salt: string; hash: string };
  avatarUrl: string | null;
  ensName: string | null;
  walletNickname: string | null;
  profileVersion: number;
  updatedAt: IsoDate;
}

export interface SessionRecord {
  token: string;
  userId: string;
  /** Epoch em ms (relógio controlável). */
  expiresAt: number;
  revoked: boolean;
}

/** `user:<id>` ou `guest:<X-Cart-Token>`. */
export type OwnerKey = `user:${string}` | `guest:${string}`;

export interface CartLineRecord {
  id: string;
  nftId: string;
  editionId: EditionId;
  quantity: number;
  /** Preço quando a linha entrou no carrinho (detecta "preço atualizado"). */
  priceAtAdd: EthString;
}

export interface CartRecord {
  id: string;
  owner: OwnerKey;
  lines: CartLineRecord[];
  couponCode: string | null;
  version: number;
  updatedAt: IsoDate;
}

export type CouponRecord =
  | { code: string; kind: 'percent'; basisPoints: number; expiresAt: IsoDate | null }
  | { code: string; kind: 'fixed'; amount: EthString; expiresAt: IsoDate | null };

export interface QuoteRecord {
  quote: Quote;
  owner: OwnerKey;
}

export interface OrderRecord {
  order: Order;
  userId: string;
  idempotencyKey: string;
  payloadHash: string;
  /** Quando a simulação do pagamento resolve (epoch ms). */
  resolveAt: number;
  plannedOutcome: 'confirmed' | 'rejected';
  plannedReason: string | null;
}

export interface WalletRecord extends Wallet {
  userId: string;
}

export interface WalletConnectionRecord {
  walletId: string;
  userId: string;
  network: Network;
  connectedAt: IsoDate;
}

export interface MockDb {
  meta: { schemaVersion: number; seed: number; sequence: number };
  users: UserRecord[];
  sessions: SessionRecord[];
  nfts: NftDetail[];
  carts: CartRecord[];
  coupons: CouponRecord[];
  favorites: Record<string, string[]>;
  quotes: QuoteRecord[];
  orders: OrderRecord[];
  wallets: WalletRecord[];
  connections: WalletConnectionRecord[];
  newsletter: string[];
}
