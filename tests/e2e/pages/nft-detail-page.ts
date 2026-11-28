import { AppPage } from './app-page';

/** Detalhe do NFT (SPEC-11 amplia com edições, quantidade e adicionar ao carrinho). */
export class NftDetailPage extends AppPage {
  goto(nftId: string, edition?: string) {
    return this.page.goto(`/nft/${nftId}${edition ? `?edicao=${edition}` : ''}`);
  }
}
