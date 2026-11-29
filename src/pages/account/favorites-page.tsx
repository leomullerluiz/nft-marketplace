import { Link } from '@tanstack/react-router';
import { Heart } from 'lucide-react';
import { NftCard, NftGrid } from '@/components/marketplace/catalog';
import { Button } from '@/components/ui/button';
import { WIDE_QUERY } from '@/facades/catalog';
import { useFavoritesFacade } from '@/facades/favorites';
import { useMediaQuery } from '@/lib/use-media-query';

/** Lista de interesse: favoritos do usuário; remover direto do card (otimista). */
export function FavoritesPage() {
  const favorites = useFavoritesFacade();
  const wide = useMediaQuery(WIDE_QUERY);
  const items = favorites.data?.items ?? [];

  return (
    <section aria-labelledby="favoritos-titulo" className="grid gap-6">
      <div className="grid gap-1">
        <h1 id="favoritos-titulo" className="text-display-sm">
          Lista de interesse
        </h1>
        {favorites.view === 'success' && (
          <p className="text-caption text-muted-foreground">
            {items.length === 1 ? '1 NFT favoritado' : `${items.length} NFTs favoritados`}
          </p>
        )}
      </div>

      {favorites.view === 'empty' ? (
        <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border px-6 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-accent-foreground">
            <Heart aria-hidden="true" />
          </span>
          <p className="text-body-lg">Você ainda não favoritou nenhum NFT</p>
          <p className="max-w-prose text-body text-muted-foreground">
            Toque no coração de um NFT para guardá-lo aqui.
          </p>
          <Button asChild>
            <Link to="/" hash="catalogo">
              Explorar catálogo
            </Link>
          </Button>
        </div>
      ) : (
        <NftGrid
          items={items}
          view={favorites.view}
          isRefreshing={false}
          label="NFTs favoritados"
          skeletonCount={6}
          error={{
            message: favorites.error?.message ?? 'Tente novamente em instantes.',
            onRetry: favorites.retry,
          }}
          renderItem={(nft) => (
            <NftCard
              nft={nft}
              variant={wide ? 'default' : 'mobile'}
              headingLevel="h2"
              isFavorite={favorites.isFavorite(nft.id)}
              favoritePending={favorites.pendingIds.has(nft.id)}
              onFavorite={(item) => void favorites.toggle(item.id, item.name, item)}
            />
          )}
        />
      )}
    </section>
  );
}
