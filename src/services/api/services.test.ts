/**
 * Cada service chama o endpoint certo (método, caminho, corpo, query) e valida
 * a resposta. Handlers deste arquivo só ecoam o contrato com amostras válidas;
 * as regras de negócio dos endpoints são testadas nos handlers reais (SPEC-06).
 */
import { delay, http as mswHttp, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { eth } from '@/lib/eth';
import {
  sampleAuthResponse,
  sampleCart,
  sampleNftDetail,
  sampleNftSummary,
  sampleOrder,
  sampleProfile,
  sampleQuote,
  sampleWallet,
} from '@/test/contract-samples';
import { apiUrl, server } from '@/test/msw-server';
import { api, serializeCatalogQuery } from '../api';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

interface Recorded {
  url: URL;
  body: unknown;
  headers: Headers;
}

/** Responde `body` em `method path` e registra as chamadas. */
function respond(method: Method, path: string, body: unknown, init: ResponseInit = {}) {
  const calls: Recorded[] = [];
  server.use(
    mswHttp[method](apiUrl(path), async ({ request }) => {
      const contentType = request.headers.get('content-type') ?? '';
      let parsed: unknown = null;
      if (contentType.includes('application/json')) parsed = await request.json();
      // `request.formData()` do Node não lê o multipart gerado pelo jsdom; o texto basta.
      else if (contentType.includes('multipart/form-data')) parsed = await request.text();
      calls.push({ url: new URL(request.url), body: parsed, headers: request.headers });
      return body === null
        ? new HttpResponse(null, { status: init.status ?? 204, headers: init.headers })
        : HttpResponse.json(body as object, init);
    }),
  );
  return calls;
}

const catalogPage = {
  items: [sampleNftSummary()],
  meta: { page: 2, pageSize: 9, total: 10, totalPages: 2 },
  facets: {
    collections: [{ value: 'musica', label: 'Música', count: 65 }],
    networks: [{ value: 'ethereum', label: 'Ethereum', count: 119 }],
    priceRange: { min: '0.02', max: '12.3' },
  },
};

describe('serializeCatalogQuery', () => {
  it('listas viram CSV ordenado; vazios são omitidos', () => {
    expect(
      serializeCatalogQuery({
        q: 'ape',
        collections: ['musica', 'arte-digital'],
        networks: ['polygon', 'ethereum'],
        minPrice: eth('0.02'),
        maxPrice: undefined,
        tab: 'new',
        sort: 'price_asc',
        page: 2,
        pageSize: 9,
      }),
    ).toEqual({
      q: 'ape',
      collections: 'arte-digital,musica',
      networks: 'ethereum,polygon',
      minPrice: '0.02',
      tab: 'new',
      sort: 'price_asc',
      page: '2',
      pageSize: '9',
    });
  });

  it('consultas equivalentes geram os mesmos parâmetros', () => {
    expect(serializeCatalogQuery({ collections: ['b', 'a'] })).toEqual(
      serializeCatalogQuery({ collections: ['a', 'b'] }),
    );
    expect(serializeCatalogQuery({ q: '', collections: [] })).toEqual({});
  });
});

describe('nfts', () => {
  it('list envia os filtros na query e valida a página', async () => {
    const calls = respond('get', '/nfts', catalogPage);
    const page = await api.nfts.list({ collections: ['musica', 'arte-digital'], page: 2 });
    expect(page.items[0]?.name).toBe('Emerald Ape #042');
    expect(calls[0]?.url.searchParams.get('collections')).toBe('arte-digital,musica');
    expect(calls[0]?.url.searchParams.get('page')).toBe('2');
  });

  it('getById codifica o id na URL', async () => {
    const calls = respond('get', '/nfts/:id', sampleNftDetail());
    await api.nfts.getById('emerald ape/42');
    expect(calls[0]?.url.pathname).toBe('/api/nfts/emerald%20ape%2F42');
  });

  it('featured', async () => {
    respond('get', '/nfts/featured', { featured: sampleNftSummary(), hero: [sampleNftSummary()] });
    await expect(api.nfts.featured()).resolves.toHaveProperty('featured.id', 'emerald-ape-042');
  });

  it('resposta fora do contrato → CONTRACT_MISMATCH', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    respond('get', '/nfts/:id', { ...sampleNftDetail(), price: 1.19 });
    await expect(api.nfts.getById('emerald-ape-042')).rejects.toMatchObject({
      code: 'CONTRACT_MISMATCH',
    });
  });

  it('signal abortado → ABORTED', async () => {
    server.use(
      mswHttp.get(apiUrl('/nfts'), async () => {
        await delay(200);
        return HttpResponse.json(catalogPage);
      }),
    );
    const controller = new AbortController();
    const request = api.nfts.list({ q: 'ape' }, controller.signal);
    controller.abort();
    await expect(request).rejects.toMatchObject({ code: 'ABORTED' });
  });
});

describe('auth', () => {
  it('register, login e session devolvem usuário + sessão', async () => {
    const register = respond('post', '/auth/register', sampleAuthResponse());
    const login = respond('post', '/auth/login', sampleAuthResponse());
    respond('get', '/auth/session', sampleAuthResponse());

    const input = { username: 'ana', email: 'ana@kurio.dev', password: 'Kurio@2026' };
    await api.auth.register(input);
    await api.auth.login({ email: 'ana@kurio.dev', password: 'Kurio@2026' });
    const session = await api.auth.session();

    expect(register[0]?.body).toEqual(input);
    expect(login[0]?.body).toEqual({ email: 'ana@kurio.dev', password: 'Kurio@2026' });
    expect(session.user.id).toBe('u-ana');
  });

  it('logout aceita 204', async () => {
    const calls = respond('post', '/auth/logout', null);
    await expect(api.auth.logout()).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
  });
});

describe('favoritos', () => {
  it('list, add (PUT) e remove (DELETE)', async () => {
    const nft = sampleNftSummary();
    respond('get', '/me/favorites', { nftIds: [nft.id], items: [nft] });
    const put = respond('put', '/me/favorites/:id', null);
    const del = respond('delete', '/me/favorites/:id', null);

    await expect(api.favorites.list()).resolves.toHaveProperty('nftIds', [nft.id]);
    await api.favorites.add('emerald-ape-042');
    await api.favorites.remove('emerald-ape-042');
    expect(put[0]?.url.pathname).toBe('/api/me/favorites/emerald-ape-042');
    expect(del[0]?.url.pathname).toBe('/api/me/favorites/emerald-ape-042');
  });
});

describe('carrinho', () => {
  it('todas as operações devolvem o carrinho validado', async () => {
    const cart = sampleCart();
    respond('get', '/cart', cart);
    const add = respond('post', '/cart/items', cart);
    const update = respond('patch', '/cart/items/:id', cart);
    const remove = respond('delete', '/cart/items/:id', cart);
    const coupon = respond('put', '/cart/coupon', { ...cart, coupon: { code: 'KURIO10' } });
    respond('delete', '/cart/coupon', cart);
    const merge = respond('post', '/cart/merge', cart);

    await api.cart.get();
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    await api.cart.updateItem('item-1', { quantity: 3 });
    await api.cart.removeItem('item-1');
    await expect(api.cart.applyCoupon({ code: 'KURIO10' })).resolves.toHaveProperty(
      'coupon.code',
      'KURIO10',
    );
    await api.cart.removeCoupon();
    await api.cart.merge({ guestCartToken: '0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e01' });

    expect(add[0]?.body).toEqual({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    expect(update[0]?.url.pathname).toBe('/api/cart/items/item-1');
    expect(update[0]?.body).toEqual({ quantity: 3 });
    expect(remove[0]?.url.pathname).toBe('/api/cart/items/item-1');
    expect(coupon[0]?.body).toEqual({ code: 'KURIO10' });
    expect(merge[0]?.body).toEqual({ guestCartToken: '0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e01' });
  });

  it('carrinho incoerente (contador errado) é rejeitado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    respond('get', '/cart', { ...sampleCart(), itemCount: 99 });
    await expect(api.cart.get()).rejects.toMatchObject({ code: 'CONTRACT_MISMATCH' });
  });
});

describe('cotação e pedido', () => {
  it('cotação envia a rede', async () => {
    const calls = respond('post', '/quotes', sampleQuote());
    await expect(api.quotes.create({ network: 'ethereum' })).resolves.toHaveProperty(
      'total',
      '26.846',
    );
    expect(calls[0]?.body).toEqual({ network: 'ethereum' });
  });

  it('pedido envia a chave de idempotência e informa reenvio', async () => {
    const calls = respond('post', '/orders', sampleOrder(), {
      headers: { 'Idempotent-Replayed': 'true' },
    });
    const input = {
      quoteId: 'quote-1',
      quoteHash: 'qh_8f3a91c2',
      walletId: 'w-1',
      network: 'ethereum' as const,
      collector: { displayName: 'Ana Lima', username: 'ana', email: 'ana@kurio.dev' },
    };
    const result = await api.orders.create(input, '0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e01');
    expect(calls[0]?.headers.get('idempotency-key')).toBe('0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e01');
    expect(calls[0]?.body).toEqual(input);
    expect(result.replayed).toBe(true);
    expect(result.order.status).toBe('confirmed');
  });

  it('pedido novo não é reenvio', async () => {
    respond('post', '/orders', sampleOrder({ status: 'pending', txHash: null }), { status: 201 });
    const result = await api.orders.create(
      {
        quoteId: 'q',
        quoteHash: 'qh_8f3a91c2',
        walletId: 'w-1',
        network: 'ethereum',
        collector: { displayName: 'Ana', username: 'ana', email: 'ana@kurio.dev' },
      },
      '0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e02',
    );
    expect(result.replayed).toBe(false);
  });

  it('consulta e lista com filtro de status', async () => {
    respond('get', '/orders/:id', sampleOrder());
    const list = respond('get', '/orders', [sampleOrder({ status: 'pending', txHash: null })]);
    await expect(api.orders.getById('order-1')).resolves.toHaveProperty('number', 'KUR-000123');
    await expect(api.orders.list({ status: 'pending' })).resolves.toHaveLength(1);
    expect(list[0]?.url.searchParams.get('status')).toBe('pending');
  });
});

describe('perfil', () => {
  it('get, update e senha', async () => {
    respond('get', '/me/profile', sampleProfile());
    const patch = respond('patch', '/me/profile', sampleProfile({ displayName: 'Ana L.' }));
    const password = respond('post', '/me/password', null);

    await api.profile.get();
    const input = {
      displayName: 'Ana L.',
      username: 'ana',
      email: 'ana@kurio.dev',
      ensName: 'ana.eth',
      walletNickname: 'Principal',
      version: 1,
    };
    await expect(api.profile.update(input)).resolves.toHaveProperty('displayName', 'Ana L.');
    await api.profile.changePassword({ currentPassword: 'Kurio@2026', newPassword: 'Nova@2027' });
    expect(patch[0]?.body).toEqual(input);
    expect(password[0]?.body).toEqual({ currentPassword: 'Kurio@2026', newPassword: 'Nova@2027' });
  });

  it('avatar vai como multipart com o campo "file"', async () => {
    const upload = respond('put', '/me/avatar', { avatarUrl: 'data:image/png;base64,AAAA' });
    const remove = respond('delete', '/me/avatar', null);
    const file = new File(['png'], 'avatar.png', { type: 'image/png' });

    await expect(api.profile.uploadAvatar(file)).resolves.toEqual({
      avatarUrl: 'data:image/png;base64,AAAA',
    });
    await api.profile.removeAvatar();

    expect(upload[0]?.headers.get('content-type')).toMatch(/multipart\/form-data; boundary=/);
    // Campo e tipo chegam; nome e bytes se perdem na conversão File (jsdom) → FormData
    // (undici) que só existe em teste. O upload real fica coberto no E2E (SPEC-14).
    expect(upload[0]?.body).toMatch(/Content-Disposition: form-data; name="file"/);
    expect(upload[0]?.body).toContain('Content-Type: image/png');
    expect(remove).toHaveLength(1);
  });
});

describe('carteiras', () => {
  it('listar, salvar, remover, conectar e desconectar', async () => {
    respond('get', '/me/wallets', { primary: sampleWallet(), secondary: null });
    const primary = respond('put', '/me/wallets/primary', sampleWallet());
    const secondary = respond(
      'put',
      '/me/wallets/secondary',
      sampleWallet({ id: 'w-2', slot: 'secondary', sameAsPrimary: true }),
    );
    const remove = respond('delete', '/me/wallets/secondary', null);
    const connect = respond('post', '/me/wallets/:id/connect', {
      walletId: 'w-1',
      network: 'polygon',
      status: 'connected',
      connectedAt: '2026-07-29T12:00:00.000Z',
    });
    const disconnect = respond('delete', '/me/wallets/:id/connection', null);

    await expect(api.wallets.list()).resolves.toHaveProperty('secondary', null);
    const input = {
      label: 'Principal',
      provider: 'metamask' as const,
      network: 'ethereum' as const,
      address: '0xA91F00000000000000000000000000000000E82C',
    };
    await api.wallets.upsertPrimary(input);
    await api.wallets.upsertSecondary({ sameAsPrimary: true });
    await api.wallets.removeSecondary();
    await expect(api.wallets.connect('w-1', { network: 'polygon' })).resolves.toHaveProperty(
      'status',
      'connected',
    );
    await api.wallets.disconnect('w-1');

    expect(primary[0]?.body).toEqual(input);
    expect(secondary[0]?.body).toEqual({ sameAsPrimary: true });
    expect(remove).toHaveLength(1);
    expect(connect[0]?.url.pathname).toBe('/api/me/wallets/w-1/connect');
    expect(connect[0]?.body).toEqual({ network: 'polygon' });
    expect(disconnect[0]?.url.pathname).toBe('/api/me/wallets/w-1/connection');
  });
});

describe('newsletter', () => {
  it('aceita 202 sem corpo', async () => {
    const calls = respond('post', '/newsletter', null, { status: 202 });
    await expect(api.newsletter.subscribe({ email: 'ana@kurio.dev' })).resolves.toBeUndefined();
    expect(calls[0]?.body).toEqual({ email: 'ana@kurio.dev' });
  });
});
