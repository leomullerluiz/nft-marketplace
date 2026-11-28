import { describe, expect, it } from 'vitest';
import {
  CartSchema,
  NftDetailSchema,
  NftSummarySchema,
  ProfileSchema,
  UserSchema,
  WalletSchema,
} from '@/contracts';
import { compare } from '@/lib/eth';
import { toCartResponse } from '../db/repositories/carts';
import { toSummary } from '../db/repositories/catalog';
import { toProfile, toUser } from '../db/repositories/users';
import { createFixtures } from './index';
import { COLLECTIONS, TOTAL_NFTS } from './catalog';

const db = createFixtures(42);

describe('fixtures', () => {
  it('60 NFTs (7 páginas de 9), cada um válido pelo contrato', () => {
    expect(db.nfts).toHaveLength(TOTAL_NFTS);
    expect(Math.ceil(db.nfts.length / 9)).toBe(7);
    for (const nft of db.nfts) {
      expect(NftDetailSchema.safeParse(nft).success, nft.id).toBe(true);
      expect(NftSummarySchema.safeParse(toSummary(nft)).success, nft.id).toBe(true);
    }
  });

  it('ids únicos', () => {
    expect(new Set(db.nfts.map((n) => n.id)).size).toBe(TOTAL_NFTS);
  });

  it('as 9 coleções do Figma têm NFTs; as 3 redes também', () => {
    expect(COLLECTIONS.map((c) => c.name)).toEqual([
      'Arte 3D',
      'Arte digital',
      'Assinaturas',
      'Colecionáveis',
      'Fotografia',
      'Generativa',
      'Jogos',
      'Música',
      'Utilidade',
    ]);
    for (const collection of COLLECTIONS) {
      expect(
        db.nfts.some((n) => n.collection.slug === collection.slug),
        collection.slug,
      ).toBe(true);
    }
    for (const network of ['ethereum', 'polygon', 'solana']) {
      expect(db.nfts.some((n) => n.network === network)).toBe(true);
    }
  });

  it('faixa de preço de 0.02 a 12.3 ETH (como no Figma)', () => {
    const prices = db.nfts.map((n) => n.price).sort(compare);
    expect(prices[0]).toBe('0.02');
    expect(prices.at(-1)).toBe('12.3');
  });

  it('NFTs do Figma com os valores das telas', () => {
    const byName = (name: string) => db.nfts.find((n) => n.name === name);
    expect(byName('Emerald Ape #042')).toMatchObject({
      price: '1.19',
      rating: { value: 4.8, count: 19 },
    });
    expect(byName('Neon Vessel #552')).toMatchObject({
      price: '1.99',
      oldPrice: '2.29',
      badge: 'RARO',
    });
    for (const name of [
      'Sage Nomad #009',
      'Cosmic Bloom #118',
      'Violet Nomad #314',
      'Ivory Baron #088',
      'Golden Beat #207',
      'Golden Signal #160',
    ]) {
      expect(byName(name), name).toBeDefined();
    }
  });

  it('variedade para filtros: promoções, raros, novos, em alta e edições esgotadas', () => {
    expect(db.nfts.filter((n) => n.oldPrice).length).toBeGreaterThanOrEqual(8);
    expect(db.nfts.filter((n) => n.badge === 'RARO').length).toBeGreaterThanOrEqual(8);
    expect(db.nfts.filter((n) => n.isNew)).toHaveLength(12);
    expect(db.nfts.filter((n) => n.isTrending)).toHaveLength(12);
    const editions = db.nfts.flatMap((n) => n.editions);
    expect(editions.some((e) => e.available === 0)).toBe(true);
    expect(db.nfts.every((n) => n.editions.map((e) => e.id).join() === '1-1,1-10,1-50,open')).toBe(
      true,
    );
  });

  it('determinístico: mesma semente → mesmo catálogo; outra semente → outro', () => {
    expect(createFixtures(42).nfts).toEqual(db.nfts);
    expect(createFixtures(7).nfts.map((n) => n.price)).not.toEqual(db.nfts.map((n) => n.price));
  });

  it('dois usuários válidos, sem senha em claro', () => {
    expect(db.users.map((u) => u.email)).toEqual(['ana@kurio.dev', 'bruno@kurio.dev']);
    for (const user of db.users) {
      expect(UserSchema.safeParse(toUser(user)).success).toBe(true);
      expect(ProfileSchema.safeParse(toProfile(user)).success).toBe(true);
    }
    expect(JSON.stringify(db)).not.toContain('Kurio@2026');
  });

  it('ana tem carteiras principal e secundária e 2 favoritos; bruno não tem carteiras e tem 1 item no carrinho', () => {
    const anaWallets = db.wallets.filter((w) => w.userId === 'u-ana');
    expect(anaWallets.map((w) => w.slot).sort()).toEqual(['primary', 'secondary']);
    for (const { userId: _u, ...wallet } of anaWallets)
      expect(WalletSchema.safeParse(wallet).success).toBe(true);
    expect(db.favorites['u-ana']).toHaveLength(2);
    expect(db.wallets.some((w) => w.userId === 'u-bruno')).toBe(false);
    const brunoCart = db.carts.find((c) => c.owner === 'user:u-bruno')!;
    expect(brunoCart.lines).toHaveLength(1);
  });

  it('cupons: KURIO10, GENESIS5 e EXPIRADO', () => {
    expect(db.coupons.map((c) => c.code)).toEqual(['KURIO10', 'GENESIS5', 'EXPIRADO']);
  });

  it('o carrinho das fixtures respeita o contrato (lido do banco ativo)', () => {
    const cart = toCartResponse(createFixtures(42).carts[0]!);
    expect(CartSchema.safeParse(cart).success).toBe(true);
  });
});
