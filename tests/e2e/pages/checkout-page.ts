import { AppPage } from './app-page';

/** Pagamento com carteira (SPEC-17 amplia com carteira, revisão e confirmação). */
export class CheckoutPage extends AppPage {
  goto() {
    return this.page.goto('/checkout/pagamento');
  }
}
