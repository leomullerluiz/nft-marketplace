import {
  PROVIDER_NETWORKS,
  type Network,
  type UpsertWalletInput,
  type Wallet,
  type WalletConnection,
  type WalletSlot,
  type WalletsResponse,
} from '@/contracts';
import { clock } from '../../utils/clock';
import { MockHttpError } from '../../utils/http-error';
import { getDb, mutate } from '../database';
import type { WalletRecord } from '../types';

const walletId = (userId: string, slot: WalletSlot) => `w-${userId.replace(/^u-/, '')}-${slot}`;

function toWallet(record: WalletRecord): Wallet {
  const { userId: _userId, ...wallet } = record;
  return wallet;
}

export function findWallet(userId: string, id: string): WalletRecord | undefined {
  return getDb().wallets.find((w) => w.userId === userId && w.id === id);
}

function bySlot(userId: string, slot: WalletSlot): WalletRecord | undefined {
  return getDb().wallets.find((w) => w.userId === userId && w.slot === slot);
}

export function listWallets(userId: string): WalletsResponse {
  const primary = bySlot(userId, 'primary');
  const secondary = bySlot(userId, 'secondary');
  return {
    primary: primary ? toWallet(primary) : null,
    secondary: secondary ? toWallet(secondary) : null,
  };
}

function upsert(
  userId: string,
  slot: WalletSlot,
  data: Omit<Wallet, 'id' | 'slot' | 'updatedAt'>,
): WalletRecord {
  return mutate((db) => {
    const record: WalletRecord = {
      ...data,
      id: walletId(userId, slot),
      slot,
      userId,
      updatedAt: clock.iso(),
    };
    db.wallets = [...db.wallets.filter((w) => !(w.userId === userId && w.slot === slot)), record];
    return record;
  });
}

export function savePrimaryWallet(userId: string, input: UpsertWalletInput): Wallet {
  const primary = upsert(userId, 'primary', {
    label: input.label,
    provider: input.provider,
    network: input.network,
    address: input.address,
    ensName: input.ensName ?? null,
    sameAsPrimary: false,
  });
  // A secundária "igual à principal" acompanha a principal.
  const secondary = bySlot(userId, 'secondary');
  if (secondary?.sameAsPrimary) saveSecondaryWallet(userId, { sameAsPrimary: true });
  return toWallet(primary);
}

export function saveSecondaryWallet(
  userId: string,
  input: UpsertWalletInput | { sameAsPrimary: true },
): Wallet {
  const primary = bySlot(userId, 'primary');
  if ('sameAsPrimary' in input) {
    if (!primary) {
      throw new MockHttpError('VALIDATION_ERROR', {
        message: 'Cadastre a carteira principal antes.',
        fieldErrors: { sameAsPrimary: ['Cadastre a carteira principal antes'] },
      });
    }
    const { userId: _u, id: _i, slot: _s, updatedAt: _d, ...copy } = primary;
    return toWallet(upsert(userId, 'secondary', { ...copy, sameAsPrimary: true }));
  }
  if (primary && primary.address.toLowerCase() === input.address.toLowerCase()) {
    throw new MockHttpError('VALIDATION_ERROR', {
      fieldErrors: {
        address: ['Este é o endereço da principal; marque "Igual à carteira principal"'],
      },
    });
  }
  return toWallet(
    upsert(userId, 'secondary', {
      label: input.label,
      provider: input.provider,
      network: input.network,
      address: input.address,
      ensName: input.ensName ?? null,
      sameAsPrimary: false,
    }),
  );
}

export function removeSecondaryWallet(userId: string): void {
  mutate((db) => {
    const id = walletId(userId, 'secondary');
    db.wallets = db.wallets.filter((w) => w.id !== id);
    db.connections = db.connections.filter((c) => c.walletId !== id);
  });
}

/** Conexão simulada da carteira numa rede (a recusa vem do cenário `wallet-refused`). */
export function connectWallet(userId: string, id: string, network: Network): WalletConnection {
  const wallet = findWallet(userId, id);
  if (!wallet) throw new MockHttpError('NOT_FOUND', { message: 'Carteira não encontrada.' });
  if (!PROVIDER_NETWORKS[wallet.provider].includes(network)) {
    throw new MockHttpError('VALIDATION_ERROR', {
      fieldErrors: { network: ['Esta carteira não suporta a rede escolhida'] },
    });
  }
  const connection = { walletId: id, userId, network, connectedAt: clock.iso() };
  mutate((db) => {
    db.connections = [...db.connections.filter((c) => c.walletId !== id), connection];
  });
  return { walletId: id, network, status: 'connected', connectedAt: connection.connectedAt };
}

export function disconnectWallet(userId: string, id: string): void {
  mutate((db) => {
    db.connections = db.connections.filter((c) => !(c.walletId === id && c.userId === userId));
  });
}

export function connectionOf(userId: string, id: string) {
  return getDb().connections.find((c) => c.walletId === id && c.userId === userId);
}
