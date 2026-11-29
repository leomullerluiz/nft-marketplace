import { describe, expect, it } from 'vitest';
import type { CatalogPage, FeaturedResponse } from '@/contracts';
import { eth } from '@/lib/eth';
import { sampleNftSummary, sampleNftUpdatedEvent } from '@/test/contract-samples';
import { createTestQueryClient } from '@/test/query-client';
import { applyNftUpdatedToCatalog } from './catalog.events';
import { catalogKeys } from './catalog.queries';

const other = sampleNftSummary({ id: 'outro', slug: 'outro', name: 'Outro' });
const page = (): CatalogPage => ({
  items: [sampleNftSummary(), other],
  meta: { page: 1, pageSize: 10, total: 2, totalPages: 1 },
  facets: { collections: [], networks: [], priceRange: { min: eth('0.1'), max: eth('9') } },
});

function setup() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(catalogKeys.list({ page: 1 }), page());
  queryClient.setQueryData(catalogKeys.list({ page: 1, sort: 'price_asc' }), page());
  queryClient.setQueryData<FeaturedResponse>(catalogKeys.featured, {
    featured: sampleNftSummary(),
    hero: [other, sampleNftSummary()],
  });
  return queryClient;
}

describe('applyNftUpdatedToCatalog', () => {
  it('atualiza preço e versão em todas as páginas e no destaque, sem tocar nos outros', () => {
    const queryClient = setup();
    applyNftUpdatedToCatalog(queryClient, sampleNftUpdatedEvent());

    for (const [, data] of queryClient.getQueriesData<CatalogPage>({ queryKey: catalogKeys.all })) {
      expect(data?.items[0]).toMatchObject({ price: '1.31', version: 2 });
      expect(data?.items[1]).toEqual(other);
    }
    const featured = queryClient.getQueryData<FeaturedResponse>(catalogKeys.featured);
    expect(featured?.featured).toMatchObject({ price: '1.31', version: 2 });
    expect(featured?.hero[0]).toBe(other);
    expect(featured?.hero[1]).toMatchObject({ price: '1.31' });
  });

  it('versão igual ou menor não regride o cache', () => {
    const queryClient = setup();
    applyNftUpdatedToCatalog(queryClient, sampleNftUpdatedEvent({ version: 5 }));
    applyNftUpdatedToCatalog(
      queryClient,
      sampleNftUpdatedEvent({
        version: 4,
        data: { price: eth('0.5'), previousPrice: eth('1.31'), editions: [] },
      }),
    );
    const data = queryClient.getQueryData<CatalogPage>(catalogKeys.list({ page: 1 }));
    expect(data?.items[0]).toMatchObject({ price: '1.31', version: 5 });
  });

  it('página sem o NFT mantém a mesma referência (sem re-render)', () => {
    const queryClient = setup();
    const before = queryClient.getQueryData(catalogKeys.list({ page: 1 }));
    applyNftUpdatedToCatalog(
      queryClient,
      sampleNftUpdatedEvent({ resource: { type: 'nft', id: 'nao-listado' } }),
    );
    expect(queryClient.getQueryData(catalogKeys.list({ page: 1 }))).toBe(before);
  });
});
