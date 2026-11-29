import { createFileRoute, notFound } from '@tanstack/react-router';
import { nftSearchSchema } from '@/app/search-params';
import { ensureNftDetail } from '@/facades/nft/nft.queries';
import { NftNotFoundPage } from '@/pages/not-found/not-found-page';
import { NftDetailSkeleton } from '@/components/marketplace/product/nft-detail-skeleton';
import { NftDetailPage } from '@/pages/nft/nft-detail-page';

export const Route = createFileRoute('/nft/$nftId')({
  validateSearch: nftSearchSchema,
  loader: async ({ context, params }) => {
    const nft = await ensureNftDetail(context.queryClient, params.nftId);
    if (!nft) throw notFound();
    return { name: nft.name, description: nft.description };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name} — Kurio` },
          { name: 'description', content: loaderData.description.slice(0, 160) },
        ]
      : [{ title: 'NFT não encontrado — Kurio' }],
  }),
  staticData: { nav: 'mercado', mobileNav: false },
  notFoundComponent: NftNotFoundPage,
  // Carregamento demorado: skeleton com as proporções da tela.
  pendingComponent: NftDetailSkeleton,
  pendingMs: 300,
  // Sem tempo mínimo de skeleton: o padrão (500 ms) segurava o conteúdo já
  // carregado e atrasava o LCP (SPEC-21).
  pendingMinMs: 0,
  component: NftDetailRoute,
});

function NftDetailRoute() {
  const { nftId } = Route.useParams();
  // `key`: trocar de NFT (carrossel) começa do zero (edição, quantidade).
  return <NftDetailPage key={nftId} nftId={nftId} />;
}
