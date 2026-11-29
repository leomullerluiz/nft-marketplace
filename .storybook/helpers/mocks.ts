import type { EthString } from '@/lib/eth';
import { kurioMocks } from '@/mocks/control/api';

/** Muda o preço no banco simulado (como `mocks.updateNft` no E2E). */
export function setNftPrice(nftId: string, price: EthString): void {
  kurioMocks.nft.update(nftId, { price });
}
