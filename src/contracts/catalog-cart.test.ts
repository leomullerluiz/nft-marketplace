import { describe, expect, it } from 'vitest';
import { eth } from '@/lib/eth';
import {
  sampleCart,
  sampleCartItem,
  sampleNftDetail,
  sampleNftSummary,
} from '@/test/contract-samples';
import { firstMessage, issuesOf } from '@/test/zod-helpers';
import {
  AddCartItemInputSchema,
  BLOCKING_CART_ISSUES,
  CartSchema,
  CatalogPageSchema,
  CatalogQuerySchema,
  CouponInputSchema,
  EDITION_LABELS,
  FavoritesResponseSchema,
  FeaturedResponseSchema,
  MergeCartInputSchema,
  NftDetailSchema,
  NftSummarySchema,
  UpdateCartItemInputSchema,
} from './index';

describe('NFTs', () => {
  it('card e detalhe válidos', () => {
    expect(NftSummarySchema.safeParse(sampleNftSummary()).success).toBe(true);
    expect(NftDetailSchema.safeParse(sampleNftDetail()).success).toBe(true);
  });

  it('preço promocional: preço antigo precisa ser maior que o atual', () => {
    const onSale = sampleNftSummary({ price: eth('1.99'), oldPrice: eth('2.29') });
    expect(NftSummarySchema.safeParse(onSale).success).toBe(true);
    expect(issuesOf(NftSummarySchema, { ...onSale, oldPrice: eth('1.99') })).toHaveProperty(
      'oldPrice',
    );
  });

  it('preço em number é rejeitado (ETH trafega como string)', () => {
    expect(issuesOf(NftSummarySchema, { ...sampleNftSummary(), price: 1.19 })).toHaveProperty(
      'price',
    );
  });

  it('a regra de preço promocional vale também no detalhe', () => {
    expect(
      NftDetailSchema.safeParse({ ...sampleNftDetail(), price: eth('3'), oldPrice: eth('2') })
        .success,
    ).toBe(false);
  });

  it('detalhe exige ao menos uma edição; aberta não tem tiragem', () => {
    expect(issuesOf(NftDetailSchema, { ...sampleNftDetail(), editions: [] })).toHaveProperty(
      'editions',
    );
    const open = sampleNftDetail().editions.find((e) => e.id === 'open');
    expect(open?.supply).toBeNull();
    expect(EDITION_LABELS.open).toBe('ABERTA');
  });

  it('consulta do catálogo: mínimo não pode passar do máximo', () => {
    expect(CatalogQuerySchema.safeParse({ minPrice: '0.02', maxPrice: '12.3' }).success).toBe(true);
    expect(firstMessage(CatalogQuerySchema, { minPrice: '5', maxPrice: '1' })).toBe(
      'O preço mínimo não pode ser maior que o máximo',
    );
    expect(CatalogQuerySchema.safeParse({ pageSize: 100 }).success).toBe(false);
    expect(CatalogQuerySchema.safeParse({ networks: ['bitcoin'] }).success).toBe(false);
  });

  it('página do catálogo com facetas', () => {
    const page = {
      items: [sampleNftSummary()],
      meta: { page: 1, pageSize: 9, total: 1, totalPages: 1 },
      facets: {
        collections: [{ value: 'musica', label: 'Música', count: 65 }],
        networks: [{ value: 'ethereum', label: 'Ethereum', count: 119 }],
        priceRange: { min: '0.02', max: '12.3' },
      },
    };
    expect(CatalogPageSchema.safeParse(page).success).toBe(true);
  });

  it('destaque e hero', () => {
    expect(
      FeaturedResponseSchema.safeParse({ featured: sampleNftSummary(), hero: [sampleNftSummary()] })
        .success,
    ).toBe(true);
    expect(
      FeaturedResponseSchema.safeParse({ featured: sampleNftSummary(), hero: [] }).success,
    ).toBe(false);
  });

  it('favoritos: itens precisam estar na lista de ids', () => {
    const nft = sampleNftSummary();
    expect(FavoritesResponseSchema.safeParse({ nftIds: [nft.id], items: [nft] }).success).toBe(
      true,
    );
    expect(FavoritesResponseSchema.safeParse({ nftIds: [], items: [nft] }).success).toBe(false);
  });
});

describe('carrinho', () => {
  it('carrinho válido', () => {
    expect(CartSchema.safeParse(sampleCart()).success).toBe(true);
    expect(CartSchema.safeParse(sampleCart({ items: [], itemCount: 0 })).success).toBe(true);
  });

  it('contador do header precisa ser a soma das quantidades', () => {
    expect(issuesOf(CartSchema, sampleCart({ itemCount: 1 }))).toEqual({
      itemCount: ['itemCount diferente da soma das quantidades'],
    });
  });

  it('problemas por linha, com os bloqueantes identificados', () => {
    const item = sampleCartItem({
      issues: [
        { code: 'PRICE_CHANGED', previousPrice: eth('1.19'), currentPrice: eth('1.31') },
        { code: 'INSUFFICIENT_AVAILABILITY', requested: 3, available: 2 },
      ],
    });
    expect(CartSchema.safeParse(sampleCart({ items: [item], itemCount: 2 })).success).toBe(true);
    expect(BLOCKING_CART_ISSUES.has('INSUFFICIENT_AVAILABILITY')).toBe(true);
    expect(BLOCKING_CART_ISSUES.has('PRICE_CHANGED')).toBe(false);
  });

  it('visitante não tem userId', () => {
    expect(CartSchema.safeParse(sampleCart({ owner: { type: 'guest' } })).success).toBe(true);
  });

  it.each([
    [0, 'A quantidade mínima é 1'],
    [1.5, 'A quantidade precisa ser um número inteiro'],
    ['2', 'Informe a quantidade'],
  ])('quantidade %j → %s', (quantity, message) => {
    expect(firstMessage(UpdateCartItemInputSchema, { quantity })).toBe(message);
    expect(firstMessage(AddCartItemInputSchema, { nftId: 'x', editionId: '1-50', quantity })).toBe(
      message,
    );
  });

  it('cupom: normaliza para maiúsculas e exige código', () => {
    expect(CouponInputSchema.parse({ code: ' kurio10 ' })).toEqual({ code: 'KURIO10' });
    expect(firstMessage(CouponInputSchema, { code: '  ' })).toBe('Informe o código promocional');
  });

  it('merge exige o uuid do carrinho do visitante', () => {
    expect(
      MergeCartInputSchema.safeParse({ guestCartToken: '0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e01' })
        .success,
    ).toBe(true);
    expect(MergeCartInputSchema.safeParse({ guestCartToken: 'abc' }).success).toBe(false);
  });
});
