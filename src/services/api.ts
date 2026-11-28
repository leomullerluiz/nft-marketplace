/**
 * Agregador dos services por recurso (padrão que o projeto já usava):
 * `api.<recurso>.<operação>()`. Só as facades importam daqui.
 */
import { authService } from './api/auth.service';
import { cartService } from './api/cart.service';
import { favoritesService } from './api/favorites.service';
import { healthService, newsletterService } from './api/misc.service';
import { nftsService } from './api/nfts.service';
import { ordersService } from './api/orders.service';
import { profileService } from './api/profile.service';
import { quotesService } from './api/quotes.service';
import { walletsService } from './api/wallets.service';

export const api = {
  auth: authService,
  nfts: nftsService,
  favorites: favoritesService,
  cart: cartService,
  quotes: quotesService,
  orders: ordersService,
  profile: profileService,
  wallets: walletsService,
  newsletter: newsletterService,
  health: healthService,
};

export type Api = typeof api;
export { serializeCatalogQuery } from './api/nfts.service';
export type { CreateOrderResult } from './api/orders.service';
