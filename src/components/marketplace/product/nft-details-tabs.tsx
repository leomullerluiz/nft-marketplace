import { BadgeCheck, Star } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { NETWORK_LABELS, type NftDetail } from '@/contracts';
import { truncateMiddle } from '@/lib/format';
import { cn } from '@/lib/utils';
import { CopyButton } from './copy-button';

interface NftDetailsTabsProps {
  nft: Pick<NftDetail, 'network' | 'contract' | 'copyright' | 'reviews' | 'rating'>;
  className?: string;
}

const reviewDate = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "Detalhes do NFT" (rede, contrato, direitos) e "Avaliações de colecionadores". */
export function NftDetailsTabs({ nft, className }: NftDetailsTabsProps) {
  return (
    <Tabs defaultValue="detalhes" className={cn('min-w-0', className)}>
      <TabsList aria-label="Informações do NFT">
        <TabsTrigger value="detalhes">Detalhes do NFT</TabsTrigger>
        <TabsTrigger value="avaliacoes">
          Avaliações de colecionadores ({nft.rating.count})
        </TabsTrigger>
      </TabsList>
      <TabsContent value="detalhes">
        <dl className="grid gap-6 md:grid-cols-3">
          <div className="grid gap-1">
            <dt className="text-caption text-muted-foreground">Rede</dt>
            <dd className="text-body font-medium">{NETWORK_LABELS[nft.network]}</dd>
          </div>
          <div className="grid gap-1">
            <dt className="text-caption text-muted-foreground">Contrato</dt>
            <dd className="grid gap-1 text-body">
              <span className="flex items-center gap-1 font-medium">
                <span title={nft.contract.address}>{truncateMiddle(nft.contract.address)}</span>
                <CopyButton value={nft.contract.address} label="Copiar endereço do contrato" />
              </span>
              <span className="flex items-center gap-1 text-caption text-muted-foreground">
                {nft.contract.verified && (
                  <BadgeCheck aria-hidden="true" className="size-4 text-success" />
                )}
                Contrato inteligente {nft.contract.standard}
                {nft.contract.verified ? ' verificado' : ''}
              </span>
            </dd>
          </div>
          <div className="grid gap-1">
            <dt className="text-caption text-muted-foreground">Direitos autorais</dt>
            <dd className="text-body">{nft.copyright}</dd>
          </div>
        </dl>
      </TabsContent>
      <TabsContent value="avaliacoes">
        {nft.reviews.length === 0 ? (
          <p className="text-body text-muted-foreground">Ainda não há avaliações.</p>
        ) : (
          <>
            <p className="mb-4 text-caption text-muted-foreground">
              Mostrando {nft.reviews.length} de {nft.rating.count} avaliações.
            </p>
            <ul className="grid gap-4 md:grid-cols-2">
              {nft.reviews.map((review) => (
                <li key={review.id} className="grid gap-2 rounded-lg border border-border p-4">
                  <p className="flex items-center justify-between gap-2 text-caption">
                    <span className="font-bold">{review.author}</span>
                    <time dateTime={review.createdAt} className="text-muted-foreground">
                      {reviewDate.format(new Date(review.createdAt))}
                    </time>
                  </p>
                  <p className="flex items-center gap-1 text-caption">
                    <Star aria-hidden="true" className="size-3.5 fill-amber text-amber" />
                    <span>
                      {review.rating}
                      <span className="sr-only"> de 5</span>
                    </span>
                  </p>
                  <p className="text-body">{review.comment}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </TabsContent>
    </Tabs>
  );
}
