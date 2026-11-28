import { QuoteSchema, type CreateQuoteInput, type Quote } from '@/contracts';
import { http, parseResponse } from '../http';

export const quotesService = {
  /** Cota o carrinho atual na rede escolhida (nunca reaproveitar cache para confirmar). */
  create: (input: CreateQuoteInput, signal?: AbortSignal): Promise<Quote> =>
    http
      .post('/quotes', input, { signal })
      .then((r) => parseResponse(QuoteSchema, r.data, 'POST /quotes')),
};
