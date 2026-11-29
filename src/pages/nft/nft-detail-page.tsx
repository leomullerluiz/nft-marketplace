import { Link } from '@tanstack/react-router';
import { PageContainer } from '@/components/layout/basics';
import { MobileTopBar } from '@/components/layout/mobile-top-bar';
import { ErrorState } from '@/components/marketplace/shared/states';
import { FavoriteButton } from '@/components/marketplace/catalog';
import {
  NftDetailSkeleton,
  NftDetailsTabs,
  NftGallery,
  NftPurchasePanel,
} from '@/components/marketplace/product';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { WIDE_QUERY } from '@/facades/catalog';
import { useFavoritesFacade } from '@/facades/favorites';
import { useNftDetailFacade, useRelatedNfts } from '@/facades/nft';
import { useMediaQuery } from '@/lib/use-media-query';
import { NftCarousel } from '../shared/nft-carousel';

/** Detalhe do NFT: galeria, compra, abas e "Mais desta coleção". */
export function NftDetailPage({ nftId }: { nftId: string }) {
  const detail = useNftDetailFacade(nftId);
  const nft = detail.data;
  const related = useRelatedNfts(nft);
  const favorites = useFavoritesFacade();
  const wide = useMediaQuery(WIDE_QUERY);

  if (!nft) {
    return detail.view === 'error' ? (
      <PageContainer>
        <ErrorState
          title="Não foi possível carregar este NFT"
          description={detail.error?.message}
          onRetry={detail.retry}
        />
      </PageContainer>
    ) : (
      <NftDetailSkeleton />
    );
  }

  const panel = (
    <NftPurchasePanel
      nft={nft}
      variant={wide ? 'desktop' : 'mobile'}
      selectedEdition={detail.selectedEdition}
      onSelectEdition={detail.selectEdition}
      quantity={detail.quantity}
      maxQuantity={detail.maxQuantity}
      onQuantityChange={detail.setQuantity}
      inCartQuantity={detail.inCartQuantity}
      unavailableReason={detail.unavailableReason}
      pendingAction={detail.pendingAction}
      onBuy={() => void detail.buyNow()}
      onAddToCart={() => void detail.addToCart()}
      isFavorite={favorites.isFavorite(nft.id)}
      favoritePending={favorites.pendingIds.has(nft.id)}
      onFavorite={() => void favorites.toggle(nft.id, nft.name, nft)}
      shareUrl={`${window.location.origin}/nft/${nft.id}`}
    />
  );
  const extras = (
    <>
      <NftDetailsTabs nft={nft} />
      <NftCarousel
        title="Mais desta coleção"
        srTitleSuffix={nft.collection.name}
        items={related.items}
        isLoading={related.isLoading}
        isFavorite={favorites.isFavorite}
        pendingIds={favorites.pendingIds}
        onFavorite={(item) => void favorites.toggle(item.id, item.name, item)}
      />
    </>
  );

  if (!wide) {
    return (
      // Espaço para a barra fixa de compra (não cobre conteúdo).
      <div className="pb-36">
        <div className="relative">
          <MobileTopBar
            title="Detalhes"
            className="absolute inset-x-0 top-0 z-10"
            action={
              <FavoriteButton
                nftName={nft.name}
                pressed={favorites.isFavorite(nft.id)}
                pending={favorites.pendingIds.has(nft.id)}
                onToggle={() => void favorites.toggle(nft.id, nft.name, nft)}
                className="size-11"
              />
            }
          />
          <NftGallery images={nft.gallery} name={nft.name} variant="mobile" />
        </div>
        {panel}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 px-6 pt-4">{extras}</div>
      </div>
    );
  }

  return (
    <PageContainer className="grid grid-cols-[minmax(0,1fr)] gap-12">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/">Início</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/" hash="catalogo">
                Mercado
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{nft.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="grid items-start gap-8 md:grid-cols-2 xl:gap-12">
        <NftGallery images={nft.gallery} name={nft.name} />
        {panel}
      </div>
      {extras}
    </PageContainer>
  );
}
