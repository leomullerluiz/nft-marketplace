import {
  WalletConnectionSchema,
  WalletSchema,
  WalletsResponseSchema,
  type ConnectWalletInput,
  type UpsertSecondaryWalletInput,
  type UpsertWalletInput,
  type Wallet,
  type WalletConnection,
  type WalletsResponse,
} from '@/contracts';
import { http, parseResponse } from '../http';

export const walletsService = {
  list: (signal?: AbortSignal): Promise<WalletsResponse> =>
    http
      .get('/me/wallets', { signal })
      .then((r) => parseResponse(WalletsResponseSchema, r.data, 'GET /me/wallets')),

  upsertPrimary: (input: UpsertWalletInput): Promise<Wallet> =>
    http
      .put('/me/wallets/primary', input)
      .then((r) => parseResponse(WalletSchema, r.data, 'PUT /me/wallets/primary')),

  upsertSecondary: (input: UpsertSecondaryWalletInput): Promise<Wallet> =>
    http
      .put('/me/wallets/secondary', input)
      .then((r) => parseResponse(WalletSchema, r.data, 'PUT /me/wallets/secondary')),

  removeSecondary: (): Promise<void> => http.delete('/me/wallets/secondary').then(() => undefined),

  /** Conexão simulada: pode ser recusada (409 WALLET_REJECTED). */
  connect: (walletId: string, input: ConnectWalletInput): Promise<WalletConnection> =>
    http
      .post(`/me/wallets/${encodeURIComponent(walletId)}/connect`, input)
      .then((r) => parseResponse(WalletConnectionSchema, r.data, 'POST /me/wallets/:id/connect')),

  disconnect: (walletId: string): Promise<void> =>
    http.delete(`/me/wallets/${encodeURIComponent(walletId)}/connection`).then(() => undefined),
};
