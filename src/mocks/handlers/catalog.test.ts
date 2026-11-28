import { describe, expect, it } from 'vitest';
import { compare, eth } from '@/lib/eth';
import { api } from '@/services/api';
import { loginAs } from '@/test/mock-auth';
import { activateScenario } from '../scenarios/runtime';

describe('GET /nfts', () => {
  it('padrão: 9 por página, 60 no total, mais recentes primeiro, facetas globais', async () => {
    const page = await api.nfts.list({});
    expect(page.meta).toEqual({ page: 1, pageSize: 9, total: 60, totalPages: 7 });
    const dates = page.items.map((n) => n.listedAt);
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(page.facets.collections).toHaveLength(9);
    expect(page.facets.collections.reduce((sum, f) => sum + f.count, 0)).toBe(60);
    expect(page.facets.priceRange).toEqual({ min: '0.02', max: '12.3' });
  });

  it('busca sem acento e sem caixa (nome, coleção, criador)', async () => {
    const byName = await api.nfts.list({ q: 'emerald' });
    expect(byName.items.map((n) => n.name)).toContain('Emerald Ape #042');
    const byCollection = await api.nfts.list({ q: 'MUSICA', pageSize: 48 });
    expect(byCollection.items.every((n) => n.collection.slug === 'musica')).toBe(true);
    expect(byCollection.meta.total).toBeGreaterThan(0);
  });

  it('filtros combinados: coleções + rede + faixa de preço', async () => {
    const query = {
      collections: ['musica', 'arte-digital'],
      networks: ['ethereum' as const],
      minPrice: eth('0.5'),
      maxPrice: eth('5'),
      pageSize: 48,
    };
    const page = await api.nfts.list(query);
    expect(page.meta.total).toBeGreaterThan(0);
    for (const nft of page.items) {
      expect(['musica', 'arte-digital']).toContain(nft.collection.slug);
      expect(nft.network).toBe('ethereum');
      expect(compare(nft.price, eth('0.5'))).toBeGreaterThanOrEqual(0);
      expect(compare(nft.price, eth('5'))).toBeLessThanOrEqual(0);
    }
  });

  it('ordenação por preço e popularidade', async () => {
    const asc = await api.nfts.list({ sort: 'price_asc', pageSize: 48 });
    const prices = asc.items.map((n) => n.price);
    expect([...prices].sort(compare)).toEqual(prices);
    expect(prices[0]).toBe('0.02');
    const desc = await api.nfts.list({ sort: 'price_desc' });
    expect(desc.items[0]?.price).toBe('12.3');
    const popular = await api.nfts.list({ sort: 'popular', pageSize: 48 });
    const pop = popular.items.map((n) => n.popularity);
    expect([...pop].sort((a, b) => b - a)).toEqual(pop);
  });

  it('abas "novos" e "em alta"', async () => {
    const fresh = await api.nfts.list({ tab: 'new', pageSize: 48 });
    expect(fresh.meta.total).toBe(12);
    expect(fresh.items.every((n) => n.isNew)).toBe(true);
    expect(
      (await api.nfts.list({ tab: 'trending', pageSize: 48 })).items.every((n) => n.isTrending),
    ).toBe(true);
  });

  it('paginação: páginas não se repetem; além da última vem vazia', async () => {
    const one = await api.nfts.list({ page: 1 });
    const two = await api.nfts.list({ page: 2 });
    expect(two.items.some((n) => one.items.some((m) => m.id === n.id))).toBe(false);
    const last = await api.nfts.list({ page: 7 });
    expect(last.items).toHaveLength(6);
    expect((await api.nfts.list({ page: 8 })).items).toEqual([]);
  });

  it('exclude remove um NFT ("Mais desta coleção")', async () => {
    const page = await api.nfts.list({
      collections: ['arte-digital'],
      exclude: 'emerald-ape-042',
      pageSize: 48,
    });
    expect(page.items.some((n) => n.id === 'emerald-ape-042')).toBe(false);
  });

  it('parâmetros inválidos → 422', async () => {
    await expect(api.nfts.list({ minPrice: eth('5'), maxPrice: eth('1') })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('cenário empty: sem resultados, facetas mantidas', async () => {
    activateScenario('empty');
    const page = await api.nfts.list({});
    expect(page.items).toEqual([]);
    expect(page.meta).toMatchObject({ total: 0, totalPages: 0 });
    expect(page.facets.collections).toHaveLength(9);
  });

  it('cenário server-error: 500 no catálogo e no detalhe', async () => {
    activateScenario('server-error');
    await expect(api.nfts.list({})).rejects.toMatchObject({ code: 'INTERNAL_ERROR', status: 500 });
    await expect(api.nfts.getById('emerald-ape-042')).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
    });
  });

  it('cenário offline: falha de rede', async () => {
    activateScenario('offline');
    await expect(api.nfts.list({})).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });
});

describe('GET /nfts/:id e /nfts/featured', () => {
  it('detalhe por id ou slug', async () => {
    const nft = await api.nfts.getById('emerald-ape-042');
    expect(nft).toMatchObject({ name: 'Emerald Ape #042', price: '1.19' });
    expect(nft.editions.find((e) => e.id === '1-1')?.available).toBe(0);
  });

  it('inexistente → 404 NFT_NOT_FOUND', async () => {
    await expect(api.nfts.getById('nao-existe')).rejects.toMatchObject({
      code: 'NFT_NOT_FOUND',
      status: 404,
    });
  });

  it('destaque e hero', async () => {
    const featured = await api.nfts.featured();
    expect(featured.featured.name).toBe('Neon Vessel #552');
    expect(featured.hero.map((n) => n.name)).toEqual([
      'Emerald Ape #042',
      'Cosmic Bloom #118',
      'Golden Beat #207',
    ]);
  });
});

describe('favoritos', () => {
  it('exigem sessão', async () => {
    await expect(api.favorites.list()).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
      status: 401,
    });
  });

  it('ana tem 2; incluir e remover são idempotentes e persistem por usuário', async () => {
    await loginAs('ana');
    expect((await api.favorites.list()).nftIds).toEqual(['emerald-ape-042', 'neon-vessel-552']);
    await api.favorites.add('golden-beat-207');
    await api.favorites.add('golden-beat-207');
    await api.favorites.remove('emerald-ape-042');
    await api.favorites.remove('emerald-ape-042');
    const list = await api.favorites.list();
    expect(list.nftIds).toEqual(['neon-vessel-552', 'golden-beat-207']);
    expect(list.items.map((n) => n.name)).toEqual(['Neon Vessel #552', 'Golden Beat #207']);

    await loginAs('bruno');
    expect((await api.favorites.list()).nftIds).toEqual([]);
  });

  it('favoritar NFT inexistente → 404', async () => {
    await loginAs('ana');
    await expect(api.favorites.add('nao-existe')).rejects.toMatchObject({ code: 'NFT_NOT_FOUND' });
  });

  it('cenário favorites-fail: 500 ao favoritar, leitura continua funcionando', async () => {
    await loginAs('ana');
    activateScenario('favorites-fail');
    await expect(api.favorites.add('golden-beat-207')).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
    });
    await expect(api.favorites.remove('emerald-ape-042')).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
    });
    expect((await api.favorites.list()).nftIds).toHaveLength(2);
  });
});
