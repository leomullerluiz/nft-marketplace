import { describe, expect, it } from 'vitest';
import { eth } from '@/lib/eth';
import {
  sampleNftUpdatedEvent,
  sampleOrder,
  sampleOrderUpdatedEvent,
  sampleQuote,
  sampleWallet,
} from '@/test/contract-samples';
import { firstMessage, issuesOf } from '@/test/zod-helpers';
import {
  BLOCKING_QUOTE_ISSUES,
  ConnectWalletInputSchema,
  CreateOrderInputSchema,
  CreateQuoteInputSchema,
  HealthResponseSchema,
  IdempotencyKeySchema,
  NftUpdatedEventSchema,
  OrderListSchema,
  OrderSchema,
  OrderUpdatedEventSchema,
  PROVIDER_NETWORKS,
  QuoteSchema,
  REALTIME_EVENT_TYPES,
  RealtimeEventBaseSchema,
  RealtimeEventSchema,
  resourceKey,
  TERMINAL_ORDER_STATUSES,
  UpsertSecondaryWalletInputSchema,
  UpsertWalletInputSchema,
  WalletConnectionSchema,
  WalletsResponseSchema,
} from './index';

describe('cotação', () => {
  it('cotação do carrinho do Figma (26.846 ETH) é coerente', () => {
    expect(QuoteSchema.safeParse(sampleQuote()).success).toBe(true);
  });

  it('cotação com cupom aplicado', () => {
    const quote = sampleQuote({
      discount: eth('2.683'),
      total: eth('24.163'),
      coupon: { code: 'KURIO10', status: 'applied', amount: eth('2.683') },
    });
    expect(QuoteSchema.safeParse(quote).success).toBe(true);
  });

  it('linha com total errado', () => {
    const quote = sampleQuote();
    quote.items[0] = { ...quote.items[0]!, lineTotal: eth('2.37') };
    expect(issuesOf(QuoteSchema, quote)).toMatchObject({
      'items.0.lineTotal': ['lineTotal diferente de unitPrice × quantity'],
    });
  });

  it('subtotal que não é a soma das linhas', () => {
    expect(issuesOf(QuoteSchema, sampleQuote({ subtotal: eth('26.8') }))).toEqual({
      subtotal: ['subtotal diferente da soma das linhas'],
    });
  });

  it('desconto maior que o subtotal', () => {
    expect(issuesOf(QuoteSchema, sampleQuote({ discount: eth('30') }))).toEqual({
      discount: ['desconto maior que o subtotal'],
    });
  });

  it('total incoerente informa o valor esperado', () => {
    expect(issuesOf(QuoteSchema, sampleQuote({ total: eth('26.83') }))).toEqual({
      total: ['total incoerente: esperado 26.846'],
    });
  });

  it('validade precisa ser posterior à emissão', () => {
    expect(
      issuesOf(QuoteSchema, sampleQuote({ expiresAt: '2026-07-29T11:59:00.000Z' })),
    ).toHaveProperty('expiresAt');
  });

  it('problemas da cotação e quais bloqueiam', () => {
    const quote = sampleQuote({
      issues: [
        {
          code: 'PRICE_CHANGED',
          nftId: 'emerald-ape-042',
          editionId: '1-50',
          previousPrice: eth('1.19'),
          currentPrice: eth('1.31'),
        },
        { code: 'EDITION_SOLD_OUT', nftId: 'neon-vessel-552', editionId: '1-1' },
        { code: 'COUPON_EXPIRED', couponCode: 'EXPIRADO' },
      ],
    });
    expect(QuoteSchema.safeParse(quote).success).toBe(true);
    expect(quote.issues.filter((i) => BLOCKING_QUOTE_ISSUES.has(i.code))).toHaveLength(1);
  });

  it('pedido de cotação só precisa da rede', () => {
    expect(CreateQuoteInputSchema.parse({ network: 'polygon' })).toEqual({ network: 'polygon' });
  });
});

describe('pedido', () => {
  it('confirmado com cupom: 2.38 − 0.238 + 0.016 = 2.158', () => {
    expect(OrderSchema.safeParse(sampleOrder()).success).toBe(true);
  });

  it('confirmado exige hash da transação', () => {
    expect(issuesOf(OrderSchema, sampleOrder({ txHash: null }))).toEqual({
      txHash: ['pedido confirmado sem txHash'],
    });
  });

  it('recusado exige motivo', () => {
    const rejected = sampleOrder({ status: 'rejected', txHash: null, failureReason: null });
    expect(issuesOf(OrderSchema, rejected)).toEqual({
      failureReason: ['pedido recusado sem failureReason'],
    });
    expect(
      OrderSchema.safeParse({ ...rejected, failureReason: 'Saldo insuficiente na carteira' })
        .success,
    ).toBe(true);
  });

  it('pendente pode ainda não ter hash', () => {
    expect(OrderSchema.safeParse(sampleOrder({ status: 'pending', txHash: null })).success).toBe(
      true,
    );
  });

  it('status fora do enum e totais incoerentes são rejeitados', () => {
    expect(OrderSchema.safeParse({ ...sampleOrder(), status: 'paid' }).success).toBe(false);
    expect(issuesOf(OrderSchema, sampleOrder({ total: eth('2.38') }))).toHaveProperty('total');
    expect(OrderListSchema.safeParse([sampleOrder()]).success).toBe(true);
  });

  it('confirmado e recusado são terminais', () => {
    expect([...TERMINAL_ORDER_STATUSES].sort()).toEqual(['confirmed', 'rejected']);
  });

  it('criação idempotente: corpo e chave', () => {
    const body = {
      quoteId: 'quote-1',
      quoteHash: 'qh_8f3a91c2',
      walletId: 'w-1',
      network: 'ethereum',
      collector: {
        displayName: 'Ana Lima',
        username: 'ana',
        email: 'ANA@kurio.dev',
        ensName: 'Ana',
      },
      note: 'Primeira compra',
    };
    const parsed = CreateOrderInputSchema.parse(body);
    expect(parsed.collector.email).toBe('ana@kurio.dev');
    expect(parsed.collector.ensName).toBe('ana.eth');
    expect(
      issuesOf(CreateOrderInputSchema, {
        ...body,
        collector: { ...body.collector, username: 'A' },
      }),
    ).toHaveProperty('collector.username');
    expect(IdempotencyKeySchema.safeParse('0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e01').success).toBe(
      true,
    );
    expect(IdempotencyKeySchema.safeParse('tentativa-1').success).toBe(false);
  });
});

describe('carteiras', () => {
  const metamask = {
    label: 'Principal',
    provider: 'metamask',
    network: 'ethereum',
    address: '0xA91F00000000000000000000000000000000E82C',
  } as const;

  it('carteiras salvas e conexão simulada', () => {
    expect(
      WalletsResponseSchema.safeParse({ primary: sampleWallet(), secondary: null }).success,
    ).toBe(true);
    expect(ConnectWalletInputSchema.safeParse({ network: 'polygon' }).success).toBe(true);
    expect(
      WalletConnectionSchema.safeParse({
        walletId: 'w-1',
        network: 'ethereum',
        status: 'connected',
        connectedAt: '2026-07-29T12:00:00.000Z',
      }).success,
    ).toBe(true);
  });

  it('carteira EVM válida, com ENS normalizado', () => {
    expect(UpsertWalletInputSchema.parse({ ...metamask, ensName: 'Nova.Kurio' }).ensName).toBe(
      'nova.kurio.eth',
    );
  });

  it('provedor precisa suportar a rede', () => {
    expect(PROVIDER_NETWORKS.metamask).not.toContain('solana');
    expect(firstMessage(UpsertWalletInputSchema, { ...metamask, network: 'solana' })).toBe(
      'Esta carteira não suporta a rede escolhida',
    );
  });

  it('formato do endereço depende da rede', () => {
    expect(issuesOf(UpsertWalletInputSchema, { ...metamask, address: '0x123' })).toEqual({
      address: ['Informe um endereço 0x com 40 caracteres hexadecimais'],
    });
    const solana = {
      label: 'Reserva',
      provider: 'walletconnect',
      network: 'solana',
      address: '7Np41oeYqPefeNQEHSv1UDhYrehxin3NStELsSKCT4K2',
    };
    expect(UpsertWalletInputSchema.safeParse(solana).success).toBe(true);
    expect(issuesOf(UpsertWalletInputSchema, { ...solana, address: metamask.address })).toEqual({
      address: ['Informe um endereço Solana válido'],
    });
  });

  it('ENS só em redes EVM', () => {
    const solanaWithEns = {
      label: 'Reserva',
      provider: 'walletconnect',
      network: 'solana',
      address: '7Np41oeYqPefeNQEHSv1UDhYrehxin3NStELsSKCT4K2',
      ensName: 'reserva',
    };
    expect(issuesOf(UpsertWalletInputSchema, solanaWithEns)).toEqual({
      ensName: ['Nome ENS só existe em redes Ethereum e Polygon'],
    });
  });

  it('apelido de 2 a 30 caracteres', () => {
    expect(firstMessage(UpsertWalletInputSchema, { ...metamask, label: 'P' })).toBe(
      'O apelido precisa ter ao menos 2 caracteres',
    );
  });

  it('secundária: dados próprios ou "igual à principal"', () => {
    expect(UpsertSecondaryWalletInputSchema.safeParse({ sameAsPrimary: true }).success).toBe(true);
    expect(UpsertSecondaryWalletInputSchema.safeParse(metamask).success).toBe(true);
    expect(UpsertSecondaryWalletInputSchema.safeParse({ sameAsPrimary: false }).success).toBe(
      false,
    );
  });
});

describe('eventos de tempo real', () => {
  it('nft.updated e order.updated válidos, discriminados pelo tipo', () => {
    const nft = RealtimeEventSchema.parse(sampleNftUpdatedEvent());
    const order = RealtimeEventSchema.parse(sampleOrderUpdatedEvent());
    expect(nft.type).toBe('nft.updated');
    expect(order.type).toBe('order.updated');
    expect(REALTIME_EVENT_TYPES).toEqual(['nft.updated', 'order.updated']);
  });

  it('envelope exige id uuid e versão inteira positiva', () => {
    const base = sampleNftUpdatedEvent();
    expect(issuesOf(RealtimeEventBaseSchema, { ...base, id: 'evt-1' })).toHaveProperty('id');
    expect(issuesOf(RealtimeEventBaseSchema, { ...base, version: 0 })).toHaveProperty('version');
    expect(issuesOf(RealtimeEventBaseSchema, { ...base, version: 1.5 })).toHaveProperty('version');
  });

  it('nft.updated é público; order.updated é só do dono', () => {
    expect(
      NftUpdatedEventSchema.safeParse(
        sampleNftUpdatedEvent({ audience: { scope: 'user', userId: 'u-ana' } } as never),
      ).success,
    ).toBe(false);
    expect(
      OrderUpdatedEventSchema.safeParse(
        sampleOrderUpdatedEvent({ audience: { scope: 'public' } } as never),
      ).success,
    ).toBe(false);
  });

  it('recurso precisa casar com o tipo do evento', () => {
    expect(
      RealtimeEventSchema.safeParse(
        sampleNftUpdatedEvent({ resource: { type: 'order', id: 'order-1' } } as never),
      ).success,
    ).toBe(false);
  });

  it('tipo desconhecido é rejeitado', () => {
    expect(
      RealtimeEventSchema.safeParse({ ...sampleNftUpdatedEvent(), type: 'cart.updated' }).success,
    ).toBe(false);
  });

  it('resourceKey identifica o recurso para o controle de versão', () => {
    expect(resourceKey(sampleNftUpdatedEvent())).toBe('nft:emerald-ape-042');
    expect(resourceKey(sampleOrderUpdatedEvent())).toBe('order:order-1');
  });
});

describe('diagnóstico', () => {
  it('health', () => {
    expect(
      HealthResponseSchema.safeParse({ status: 'ok', mocks: true, scenario: ['default'] }).success,
    ).toBe(true);
    expect(
      HealthResponseSchema.safeParse({ status: 'ok', mocks: true, scenario: [] }).success,
    ).toBe(false);
  });
});
