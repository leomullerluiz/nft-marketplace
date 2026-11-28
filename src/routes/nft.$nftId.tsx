import { createFileRoute, notFound } from '@tanstack/react-router';
import { nftSearchSchema } from '@/app/search-params';
import { ensureNftDetail } from '@/facades/nft';
import { NftNotFoundPage } from '@/pages/not-found/not-found-page';
import { NftDetailPage } from '@/pages/placeholders';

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
  component: NftDetailRoute,
});

function NftDetailRoute() {
  const { name, description } = Route.useLoaderData();
  return <NftDetailPage name={name} description={description} />;
}
