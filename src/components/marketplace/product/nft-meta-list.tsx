import type { NftDetail } from '@/contracts';
import { cn } from '@/lib/utils';

interface NftMetaListProps {
  nft: Pick<NftDetail, 'tokenId' | 'collection' | 'attributes'>;
  className?: string;
}

/** ID do token, Coleção e Atributos. */
export function NftMetaList({ nft, className }: NftMetaListProps) {
  return (
    <dl className={cn('grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-caption', className)}>
      <dt className="text-muted-foreground">ID do token</dt>
      <dd className="font-medium">{nft.tokenId}</dd>
      <dt className="text-muted-foreground">Coleção</dt>
      <dd className="font-medium">{nft.collection.name}</dd>
      {nft.attributes.length > 0 && (
        <>
          <dt className="text-muted-foreground">Atributos</dt>
          <dd>
            <ul className="flex flex-wrap gap-1.5">
              {nft.attributes.map((attribute) => (
                <li
                  key={attribute.trait}
                  className="rounded-full border border-input-strong px-2 py-0.5"
                >
                  {attribute.trait}: <span className="font-medium">{attribute.value}</span>
                </li>
              ))}
            </ul>
          </dd>
        </>
      )}
    </dl>
  );
}
