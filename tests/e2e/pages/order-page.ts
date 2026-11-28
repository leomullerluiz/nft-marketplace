import { AppPage } from './app-page';

/** Estado do pedido / confirmação (SPEC-18). */
export class OrderPage extends AppPage {
  goto(orderId: string) {
    return this.page.goto(`/pedidos/${encodeURIComponent(orderId)}`);
  }
}
