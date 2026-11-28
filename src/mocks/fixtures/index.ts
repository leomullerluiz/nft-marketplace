/**
 * Estado inicial do banco simulado. Credenciais fictícias (README):
 * ana@kurio.dev e bruno@kurio.dev, senha "Kurio@2026" — aqui só salt + hash
 * PBKDF2 pré-calculados, nunca a senha em claro.
 */
import { eth } from '@/lib/eth';
import type { CouponRecord, MockDb, UserRecord, WalletRecord } from '../db/types';
import { createCatalog } from './catalog';

export const SCHEMA_VERSION = 1;
const CREATED_AT = '2026-11-01T12:00:00.000Z';

export const FIXTURE_USERS: UserRecord[] = [
  {
    id: 'u-ana',
    username: 'ana',
    displayName: 'Ana Lima',
    email: 'ana@kurio.dev',
    password: {
      salt: 'Z3WMcWsDqTTF8YHHYy9PZQ==',
      hash: 'ZPLz9BOkjrxxcblOL9+c5uAv50FEcTGb2WhxBF0uIeo=',
    },
    avatarUrl: null,
    ensName: 'ana.kurio.eth',
    walletNickname: 'Principal',
    profileVersion: 1,
    updatedAt: CREATED_AT,
  },
  {
    id: 'u-bruno',
    username: 'bruno',
    displayName: 'Bruno Costa',
    email: 'bruno@kurio.dev',
    password: {
      salt: '016IXaYhiSdBsEm4AjPF2w==',
      hash: 'AFKsrR7LvAa/ZnPfMox59APQ5U6BqYMlW0Bj1sKbgnc=',
    },
    avatarUrl: null,
    ensName: null,
    walletNickname: null,
    profileVersion: 1,
    updatedAt: CREATED_AT,
  },
];

/** Usuário extra do cenário `signup-conflict` (e-mail novo@kurio.dev já existe). */
export const CONFLICT_USER: UserRecord = {
  id: 'u-novo',
  username: 'novo',
  displayName: 'Novo Colecionador',
  email: 'novo@kurio.dev',
  password: {
    salt: 'EnTnBrzB6D40NiFD6mKrpg==',
    hash: 'yIm0Fm8qxwiP3AclsV60JPOtyKWl9nqz7iBAgwjkNow=',
  },
  avatarUrl: null,
  ensName: null,
  walletNickname: null,
  profileVersion: 1,
  updatedAt: CREATED_AT,
};

export const FIXTURE_COUPONS: CouponRecord[] = [
  { code: 'KURIO10', kind: 'percent', basisPoints: 1000, expiresAt: null },
  { code: 'GENESIS5', kind: 'fixed', amount: eth('0.05'), expiresAt: null },
  { code: 'EXPIRADO', kind: 'percent', basisPoints: 2000, expiresAt: '2026-01-01T00:00:00.000Z' },
];

/** Carteiras do Figma: Principal 0xA91F…E82C (Ethereum) e Reserva nova.kurio.eth (Polygon). */
const FIXTURE_WALLETS: WalletRecord[] = [
  {
    id: 'w-ana-primary',
    userId: 'u-ana',
    slot: 'primary',
    label: 'Principal',
    provider: 'metamask',
    address: '0xA91F3b5C7d9E0f1A2b3C4d5E6f7A8b9C0d1EE82C',
    network: 'ethereum',
    ensName: null,
    sameAsPrimary: false,
    updatedAt: CREATED_AT,
  },
  {
    id: 'w-ana-secondary',
    userId: 'u-ana',
    slot: 'secondary',
    label: 'Reserva',
    provider: 'coinbase',
    address: '0x5B7e2D9c4A1f8E3b6C0d2F4a9B1c3E5d7F9a0B2C',
    network: 'polygon',
    ensName: 'nova.kurio.eth',
    sameAsPrimary: false,
    updatedAt: CREATED_AT,
  },
];

export function createFixtures(seed: number): MockDb {
  const nfts = createCatalog(seed);
  const byName = (name: string) => nfts.find((n) => n.name === name)!;
  const ivory = byName('Ivory Baron #088');

  return {
    meta: { schemaVersion: SCHEMA_VERSION, seed, sequence: 0 },
    users: structuredClone(FIXTURE_USERS),
    sessions: [],
    nfts,
    carts: [
      {
        id: 'cart-bruno',
        owner: 'user:u-bruno',
        lines: [
          {
            id: 'line-bruno-1',
            nftId: ivory.id,
            editionId: '1-50',
            quantity: 1,
            priceAtAdd: ivory.price,
          },
        ],
        couponCode: null,
        version: 1,
        updatedAt: CREATED_AT,
      },
    ],
    coupons: structuredClone(FIXTURE_COUPONS),
    favorites: {
      'u-ana': [byName('Emerald Ape #042').id, byName('Neon Vessel #552').id],
      'u-bruno': [],
    },
    quotes: [],
    orders: [],
    wallets: structuredClone(FIXTURE_WALLETS),
    connections: [],
    newsletter: [],
  };
}
