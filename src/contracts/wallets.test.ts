import { describe, expect, it } from 'vitest';
import { issuesOf } from '@/test/zod-helpers';
import {
  PROVIDER_NETWORKS,
  UpsertSecondaryWalletInputSchema,
  UpsertWalletInputSchema,
} from './wallets';

const EVM = '0xA91F3b5C7d9E0f1A2b3C4d5E6f7A8b9C0d1EE82C';
const VALID = {
  label: 'Principal',
  provider: 'metamask',
  network: 'ethereum',
  address: EVM,
} as const;

const addressErrors = (address: string, network = 'ethereum', provider = 'metamask') =>
  issuesOf(UpsertWalletInputSchema, { ...VALID, address, network, provider }).address;

describe('UpsertWalletInputSchema', () => {
  it('endereço EVM válido', () => {
    expect(UpsertWalletInputSchema.safeParse(VALID).success).toBe(true);
  });

  it.each([
    ['39 hex', `0x${'a'.repeat(39)}`],
    ['41 hex', `0x${'a'.repeat(41)}`],
    ['sem 0x', 'a'.repeat(40)],
    ['caractere não hex', `0x${'g'.repeat(40)}`],
  ])('endereço inválido: %s', (_label, address) => {
    expect(addressErrors(address)).toEqual([
      'Informe um endereço 0x com 40 caracteres hexadecimais',
    ]);
  });

  it('Solana usa base58 (e só via WalletConnect)', () => {
    const solana = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';
    expect(addressErrors(solana, 'solana', 'walletconnect')).toBeUndefined();
    expect(addressErrors(EVM, 'solana', 'walletconnect')).toEqual([
      'Informe um endereço Solana válido',
    ]);
    expect(
      issuesOf(UpsertWalletInputSchema, { ...VALID, network: 'solana', address: solana }).network,
    ).toEqual(['Esta carteira não suporta a rede escolhida']);
  });

  it('compatibilidade rede × provedor (regra simulada)', () => {
    expect(PROVIDER_NETWORKS.metamask).toEqual(['ethereum', 'polygon']);
    expect(PROVIDER_NETWORKS.coinbase).toEqual(['ethereum', 'polygon']);
    expect(PROVIDER_NETWORKS.walletconnect).toContain('solana');
  });

  it('ENS opcional, com subdomínio, só em rede EVM', () => {
    expect(UpsertWalletInputSchema.parse({ ...VALID, ensName: 'Nova.Kurio' }).ensName).toBe(
      'nova.kurio.eth',
    );
    expect(UpsertWalletInputSchema.parse({ ...VALID, ensName: null }).ensName).toBeNull();
    expect(
      issuesOf(UpsertWalletInputSchema, {
        ...VALID,
        provider: 'walletconnect',
        network: 'solana',
        address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
        ensName: 'nova.kurio',
      }).ensName,
    ).toEqual(['Nome ENS só existe em redes Ethereum e Polygon']);
  });

  it('secundária aceita "igual à principal" ou dados próprios', () => {
    expect(UpsertSecondaryWalletInputSchema.safeParse({ sameAsPrimary: true }).success).toBe(true);
    expect(UpsertSecondaryWalletInputSchema.safeParse(VALID).success).toBe(true);
    expect(UpsertSecondaryWalletInputSchema.safeParse({ sameAsPrimary: false }).success).toBe(
      false,
    );
  });
});
