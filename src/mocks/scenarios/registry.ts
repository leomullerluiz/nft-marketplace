import { add, percentOf } from '@/lib/eth';
import { getCart } from '../db/repositories/carts';
import { getNft, updateNft } from '../db/repositories/catalog';
import { ensureUser } from '../db/repositories/users';
import { CONFLICT_USER } from '../fixtures';
import type { Scenario } from './types';

const PAYMENT_DEFAULT = { outcome: 'confirmed', afterMs: 3000 } as const;

/** Primeira linha do carrinho de quem está cotando (alvo das mudanças no checkout). */
function firstLine(owner: Parameters<NonNullable<Scenario['beforeQuote']>>[0]['owner']) {
  return getCart(owner)?.lines[0];
}

export const SCENARIOS: Record<string, Scenario> = {
  default: {
    name: 'default',
    description: 'Sucesso, latência variável (semente fixa), pagamento confirmado em 3s.',
    payment: PAYMENT_DEFAULT,
  },
  empty: {
    name: 'empty',
    description: 'Catálogo sem resultados.',
    rules: [{ match: { method: 'get', route: '/nfts' }, effect: { type: 'empty' } }],
  },
  slow: {
    name: 'slow',
    description: 'Latência de 2 a 4s em tudo (skeletons).',
    latency: { minMs: 2000, maxMs: 4000 },
  },
  'out-of-order': {
    name: 'out-of-order',
    description: 'GET /nfts com atrasos decrescentes: a 1ª requisição responde por último.',
    rules: [
      {
        match: { method: 'get', route: '/nfts' },
        effect: { type: 'delay-sequence', sequence: [1500, 900, 400, 150] },
      },
    ],
  },
  offline: {
    name: 'offline',
    description: 'Sem conexão: falha de rede em tudo e socket recusando conexão.',
    rules: [{ match: { route: '*' }, effect: { type: 'network-error' } }],
    socket: { refuseConnections: true },
  },
  'server-error': {
    name: 'server-error',
    description: '500 no catálogo e no detalhe.',
    rules: [
      {
        match: { method: 'get', route: '/nfts' },
        effect: { type: 'error', code: 'INTERNAL_ERROR' },
      },
      {
        match: { method: 'get', route: '/nfts/:id' },
        effect: { type: 'error', code: 'INTERNAL_ERROR' },
      },
    ],
  },
  flaky: {
    name: 'flaky',
    description: '503 nas 2 primeiras chamadas de cada rota, depois sucesso.',
    rules: [
      { match: { route: '*' }, effect: { type: 'error', code: 'SERVICE_UNAVAILABLE', times: 2 } },
    ],
  },
  'session-expired': {
    name: 'session-expired',
    description: 'A sessão expira 10s após o login.',
    sessionTtlMs: 10_000,
  },
  forbidden: {
    name: 'forbidden',
    description: 'GET /orders/:id responde 403.',
    rules: [
      {
        match: { method: 'get', route: '/orders/:id' },
        effect: { type: 'error', code: 'FORBIDDEN' },
      },
    ],
  },
  'signup-conflict': {
    name: 'signup-conflict',
    description: 'O e-mail novo@kurio.dev já está cadastrado.',
    onActivate: () => ensureUser(CONFLICT_USER),
  },
  'favorites-fail': {
    name: 'favorites-fail',
    description: 'Favoritar e desfavoritar respondem 500.',
    rules: [
      {
        match: { method: 'put', route: '/me/favorites/:nftId' },
        effect: { type: 'error', code: 'INTERNAL_ERROR' },
      },
      {
        match: { method: 'delete', route: '/me/favorites/:nftId' },
        effect: { type: 'error', code: 'INTERNAL_ERROR' },
      },
    ],
  },
  'price-change-checkout': {
    name: 'price-change-checkout',
    description: 'Na revisão do pedido, o preço do 1º item do carrinho sobe 10% (com nft.updated).',
    beforeQuote: ({ owner, purpose }) => {
      const line = firstLine(owner);
      const nft = line && getNft(line.nftId);
      if (purpose !== 'review' || !nft) return false;
      updateNft(nft.id, { price: add(nft.price, percentOf(nft.price, 1000)) });
      return true;
    },
  },
  'sold-out-checkout': {
    name: 'sold-out-checkout',
    description: 'Na revisão do pedido, a edição do 1º item do carrinho esgota (com nft.updated).',
    beforeQuote: ({ owner, purpose }) => {
      const line = firstLine(owner);
      if (purpose !== 'review' || !line) return false;
      updateNft(line.nftId, { editions: [{ id: line.editionId, available: 0 }] });
      return true;
    },
  },
  'order-timeout': {
    name: 'order-timeout',
    description: 'POST /orders processa o pedido mas a 1ª resposta chega depois do timeout.',
    rules: [
      {
        match: { method: 'post', route: '/orders' },
        effect: { type: 'timeout-after-commit', times: 1 },
      },
    ],
  },
  'payment-rejected': {
    name: 'payment-rejected',
    description: 'O pagamento é recusado ("Saldo insuficiente na carteira").',
    payment: { outcome: 'rejected', afterMs: 3000, reason: 'Saldo insuficiente na carteira' },
  },
  'payment-slow': {
    name: 'payment-slow',
    description: 'O pedido fica pendente por 20s (derrubar o socket, recarregar a página).',
    payment: { outcome: 'confirmed', afterMs: 20_000 },
  },
  'wallet-refused': {
    name: 'wallet-refused',
    description: 'A carteira recusa a conexão (409 WALLET_REJECTED).',
    rules: [
      {
        match: { method: 'post', route: '/me/wallets/:walletId/connect' },
        effect: { type: 'error', code: 'WALLET_REJECTED' },
      },
    ],
  },
};

export const SCENARIO_NAMES = Object.keys(SCENARIOS);
