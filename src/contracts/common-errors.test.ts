import { describe, expect, it } from 'vitest';
import { issuesOf } from '@/test/zod-helpers';
import {
  ApiErrorBodySchema,
  CLIENT_ERROR_CODES,
  FacetSchema,
  ImageRefSchema,
  IsoDateSchema,
  isServerErrorCode,
  NETWORK_LABELS,
  NetworkSchema,
  PageMetaSchema,
  RETRYABLE_ERROR_CODES,
  SERVER_ERROR_STATUS,
  ServerErrorCodeSchema,
} from './index';

describe('tipos comuns', () => {
  it('ISO em UTC (formato de Date#toISOString)', () => {
    expect(IsoDateSchema.safeParse(new Date(0).toISOString()).success).toBe(true);
    expect(IsoDateSchema.safeParse('29/07/2026').success).toBe(false);
  });

  it('redes conhecidas, com rótulo para a UI', () => {
    expect(NetworkSchema.options).toEqual(['ethereum', 'polygon', 'solana']);
    expect(NETWORK_LABELS.polygon).toBe('Polygon');
    expect(NetworkSchema.safeParse('bitcoin').success).toBe(false);
  });

  it('imagem relevante exige texto alternativo e dimensões', () => {
    const image = { src: '/a.webp', alt: 'Arte do NFT', width: 640, height: 640 };
    expect(ImageRefSchema.safeParse(image).success).toBe(true);
    expect(issuesOf(ImageRefSchema, { ...image, alt: '' })).toHaveProperty('alt');
    expect(issuesOf(ImageRefSchema, { ...image, width: 0 })).toHaveProperty('width');
  });

  it('paginação coerente: totalPages = ceil(total / pageSize)', () => {
    expect(
      PageMetaSchema.safeParse({ page: 1, pageSize: 9, total: 60, totalPages: 7 }).success,
    ).toBe(true);
    expect(
      PageMetaSchema.safeParse({ page: 1, pageSize: 9, total: 0, totalPages: 0 }).success,
    ).toBe(true);
    expect(
      issuesOf(PageMetaSchema, { page: 1, pageSize: 9, total: 60, totalPages: 6 }),
    ).toHaveProperty('totalPages');
  });

  it('faceta com contagem não negativa', () => {
    expect(FacetSchema.safeParse({ value: 'musica', label: 'Música', count: 65 }).success).toBe(
      true,
    );
    expect(FacetSchema.safeParse({ value: 'musica', label: 'Música', count: -1 }).success).toBe(
      false,
    );
  });
});

describe('erros', () => {
  it.each([
    ['UNAUTHENTICATED', 401],
    ['SESSION_EXPIRED', 401],
    ['FORBIDDEN', 403],
    ['NFT_NOT_FOUND', 404],
    ['AVAILABILITY_CONFLICT', 409],
    ['QUOTE_OUTDATED', 409],
    ['IDEMPOTENCY_CONFLICT', 409],
    ['QUOTE_EXPIRED', 410],
    ['COUPON_EXPIRED', 422],
    ['RATE_LIMITED', 429],
    ['SERVICE_UNAVAILABLE', 503],
  ] as const)('%s responde %i', (code, status) => {
    expect(SERVER_ERROR_STATUS[code]).toBe(status);
  });

  it('códigos de cliente não se confundem com os do servidor', () => {
    for (const code of CLIENT_ERROR_CODES) {
      expect(isServerErrorCode(code)).toBe(false);
      expect(ServerErrorCodeSchema.safeParse(code).success).toBe(false);
    }
    expect(isServerErrorCode('NFT_NOT_FOUND')).toBe(true);
    expect(isServerErrorCode(42)).toBe(false);
  });

  it('só falhas transitórias são repetíveis', () => {
    expect(RETRYABLE_ERROR_CODES.has('SERVICE_UNAVAILABLE')).toBe(true);
    expect(RETRYABLE_ERROR_CODES.has('TIMEOUT')).toBe(true);
    expect(RETRYABLE_ERROR_CODES.has('VALIDATION_ERROR')).toBe(false);
    expect(RETRYABLE_ERROR_CODES.has('IDEMPOTENCY_CONFLICT')).toBe(false);
  });

  it('envelope de erro completo', () => {
    const body = {
      error: {
        code: 'AVAILABILITY_CONFLICT',
        message: 'Restam apenas 2 unidades da edição 1/50.',
        fieldErrors: { quantity: ['Máximo de 2 unidades'] },
        details: { nftId: 'emerald-ape-042', editionId: '1-50', available: 2 },
        retryable: false,
        requestId: 'req_01H',
      },
    };
    expect(ApiErrorBodySchema.parse(body)).toEqual(body);
  });

  it('envelope rejeita código desconhecido e exige retryable', () => {
    expect(
      ApiErrorBodySchema.safeParse({ error: { code: 'OOPS', message: 'x', retryable: false } })
        .success,
    ).toBe(false);
    expect(
      ApiErrorBodySchema.safeParse({ error: { code: 'NOT_FOUND', message: 'x' } }).success,
    ).toBe(false);
  });
});
