import { useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import {
  ActiveFilterChips,
  CatalogPagination,
  CatalogToolbar,
  FilterSidebar,
  FiltersSheet,
  NftCard,
  NftGrid,
  SearchField,
  type FilterChip,
} from '@/components/marketplace/catalog';
import {
  BlogCard,
  FeaturedNftBanner,
  HeroBanner,
  PromoCard,
  SectionHeader,
} from '@/components/marketplace/home';
import { PageContainer } from '@/components/layout/basics';
import { NETWORK_LABELS, type NftSummary } from '@/contracts';
import { BLOG, PROMOS } from '@/content/home';
import {
  useCatalogFacade,
  useFeaturedFacade,
  WIDE_QUERY,
  type CatalogFacade,
} from '@/facades/catalog';
import { useFavoritesFacade } from '@/facades/favorites';
import { formatEth } from '@/lib/eth';
import { REDUCED_MOTION_QUERY, matchesMedia, useMediaQuery } from '@/lib/use-media-query';

export const CATALOG_SECTION_ID = 'catalogo';
const CATALOG_TITLE_ID = 'catalogo-titulo';

/** Leva ao topo do catálogo e move o foco para o título (EXPLORAR, troca de página). */
function focusCatalog() {
  const title = document.getElementById(CATALOG_TITLE_ID);
  if (!title) return;
  title.focus({ preventScroll: true });
  document.getElementById(CATALOG_SECTION_ID)?.scrollIntoView({
    block: 'start',
    behavior: matchesMedia(REDUCED_MOTION_QUERY) ? 'auto' : 'smooth',
  });
}

function filterChips(catalog: CatalogFacade): FilterChip[] {
  const { query, facets } = catalog;
  const chips: FilterChip[] = [];
  if (query.busca) {
    chips.push({
      key: 'busca',
      label: `Busca: “${query.busca}”`,
      onRemove: () => catalog.submitSearch(''),
    });
  }
  for (const slug of query.colecoes) {
    const label = facets?.collections.find((facet) => facet.value === slug)?.label ?? slug;
    chips.push({ key: `colecao-${slug}`, label, onRemove: () => catalog.toggleCollection(slug) });
  }
  for (const network of query.redes) {
    chips.push({
      key: `rede-${network}`,
      label: NETWORK_LABELS[network],
      onRemove: () => catalog.toggleNetwork(network),
    });
  }
  if (query.min !== undefined || query.max !== undefined) {
    const min = query.min ?? facets?.priceRange.min;
    const max = query.max ?? facets?.priceRange.max;
    chips.push({
      key: 'preco',
      label: min && max ? `Preço: ${formatEth(min, { unit: false })} – ${formatEth(max)}` : 'Preço',
      onRemove: () => catalog.setPriceRange(undefined, undefined),
    });
  }
  return chips;
}

function resultsSummary(catalog: CatalogFacade): string | null {
  const { meta, items } = catalog;
  if (!meta || meta.total === 0 || items.length === 0) return null;
  const start = (meta.page - 1) * meta.pageSize + 1;
  return `Mostrando ${start}–${start + items.length - 1} de ${meta.total}`;
}

/** Início: hero, catálogo com filtros na URL, promoções e blog. */
export function HomePage() {
  const catalog = useCatalogFacade();
  const featured = useFeaturedFacade();
  const favorites = useFavoritesFacade();
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);

  const openDetail = (nft: NftSummary) =>
    void navigate({ to: '/nft/$nftId', params: { nftId: nft.id } });

  const search = (
    <SearchField
      value={catalog.query.busca ?? ''}
      onChange={catalog.setSearch}
      onSubmit={catalog.submitSearch}
      label="Buscar NFTs e coleções"
      className={wide ? 'max-w-sm lg:hidden' : undefined}
    />
  );

  const sidebar = (
    <FilterSidebar
      facets={catalog.facets}
      collections={catalog.query.colecoes}
      networks={catalog.query.redes}
      price={{ min: catalog.query.min, max: catalog.query.max }}
      onToggleCollection={catalog.toggleCollection}
      onToggleNetwork={catalog.toggleNetwork}
      onPriceApply={catalog.setPriceRange}
    />
  );

  const filtersSheet = (
    <FiltersSheet
      activeCount={catalog.activeFilterCount}
      resultCount={catalog.meta?.total}
      side={wide ? 'right' : 'bottom'}
    >
      {sidebar}
    </FiltersSheet>
  );

  const summary = resultsSummary(catalog);
  const backgroundError = catalog.error && catalog.view === 'success';

  return (
    <PageContainer className="grid grid-cols-[minmax(0,1fr)] gap-12 md:gap-24">
      {/* Mobile (Figma): busca "Explorar coleções" + filtros no topo. */}
      {!wide && (
        <div className="flex items-center gap-2">
          {search}
          {filtersSheet}
        </div>
      )}

      <HeroBanner
        slides={featured.data?.hero.map((nft) => ({
          id: nft.id,
          name: nft.name,
          image: nft.image,
        }))}
        onExplore={focusCatalog}
      />

      <section
        id={CATALOG_SECTION_ID}
        aria-labelledby={CATALOG_TITLE_ID}
        className="grid scroll-mt-6 grid-cols-[minmax(0,1fr)] gap-6"
      >
        <h2 id={CATALOG_TITLE_ID} tabIndex={-1} className="text-heading focus:outline-none">
          Explore o mercado
        </h2>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 xl:grid-cols-[300px_minmax(0,1fr)] xl:gap-12">
          <aside aria-label="Filtros do catálogo" className="hidden content-start gap-8 xl:grid">
            {sidebar}
            <FeaturedNftBanner nft={featured.data?.featured} />
          </aside>

          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-6">
            {wide && (
              <div className="flex flex-wrap items-center gap-3 xl:hidden">
                {search}
                {filtersSheet}
              </div>
            )}

            <CatalogToolbar
              tab={catalog.query.aba}
              sort={catalog.query.ordem}
              onTabChange={catalog.setTab}
              onSortChange={catalog.setSort}
            >
              <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
                <ActiveFilterChips chips={filterChips(catalog)} onClear={catalog.clearFilters} />
                {summary && <p className="text-caption text-muted-foreground">{summary}</p>}
                {backgroundError && (
                  <p
                    role="alert"
                    className="flex flex-wrap items-center gap-2 rounded-md border border-coral bg-secondary px-3 py-2 text-body"
                  >
                    Não foi possível atualizar os resultados.
                    <Button variant="link" size="sm" onClick={catalog.retry}>
                      Tentar novamente
                    </Button>
                  </p>
                )}
                <NftGrid
                  items={catalog.items}
                  view={catalog.view}
                  isRefreshing={catalog.isRefreshing}
                  skeletonCount={catalog.apiQuery.pageSize}
                  label="Resultados do catálogo"
                  masonry
                  renderItem={(nft) => (
                    <NftCard
                      nft={nft}
                      variant={wide ? 'default' : 'mobile'}
                      isFavorite={favorites.isFavorite(nft.id)}
                      favoritePending={favorites.pendingIds.has(nft.id)}
                      onFavorite={(item) => void favorites.toggle(item.id, item.name, item)}
                      // Carrinho chega na SPEC-13: até lá, leva ao detalhe para escolher a edição.
                      onAddToCart={openDetail}
                    />
                  )}
                  empty={{
                    title: 'Nenhum NFT encontrado para esses filtros',
                    description: 'Tente outros termos ou remova alguns filtros.',
                    action: { label: 'Limpar filtros', onClick: catalog.clearFilters },
                  }}
                  error={{
                    message: catalog.error?.message ?? 'Tente novamente em instantes.',
                    onRetry: catalog.retry,
                  }}
                />
                {catalog.meta && catalog.view === 'success' && (
                  <CatalogPagination
                    page={catalog.query.pagina}
                    totalPages={catalog.meta.totalPages}
                    onPageChange={(page) => {
                      catalog.goToPage(page);
                      focusCatalog();
                    }}
                  />
                )}
              </div>
            </CatalogToolbar>
          </div>
        </div>
      </section>

      <section aria-label="Promoções" className="grid gap-6 lg:grid-cols-2">
        {PROMOS.map((promo) => (
          <PromoCard key={promo.id} promo={promo} />
        ))}
      </section>

      <section aria-labelledby="blog-titulo" className="grid gap-8">
        <SectionHeader id="blog-titulo" title={BLOG.title} subtitle={BLOG.subtitle} />
        <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-4">
          {BLOG.posts.map((post) => (
            <BlogCard key={post.id} post={post} />
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
