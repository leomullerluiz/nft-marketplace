import { z } from 'zod';

export { EthStringSchema, type EthString } from '@/lib/eth';

/** Header de rastreio enviado em toda requisição (aparece nos logs dos mocks). */
export const REQUEST_ID_HEADER = 'X-Request-Id';

export const IdSchema = z.string().min(1);

/** ISO 8601 em UTC ("2026-07-29T12:00:00.000Z"), como `Date#toISOString`. */
export const IsoDateSchema = z.iso.datetime();
export type IsoDate = z.infer<typeof IsoDateSchema>;

export const NetworkSchema = z.enum(['ethereum', 'polygon', 'solana']);
export type Network = z.infer<typeof NetworkSchema>;

export const NETWORK_LABELS: Record<Network, string> = {
  ethereum: 'Ethereum',
  polygon: 'Polygon',
  solana: 'Solana',
};

/** Imagem relevante: sempre com texto alternativo e dimensões (evita CLS). */
export const ImageRefSchema = z.object({
  src: z.string().min(1),
  alt: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  srcSet: z.string().optional(),
});
export type ImageRef = z.infer<typeof ImageRefSchema>;

export const PageMetaSchema = z
  .object({
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1),
    total: z.number().int().min(0),
    totalPages: z.number().int().min(0),
  })
  .refine((meta) => meta.totalPages === Math.ceil(meta.total / meta.pageSize), {
    message: 'totalPages incoerente com total/pageSize',
    path: ['totalPages'],
  });
export type PageMeta = z.infer<typeof PageMetaSchema>;

/** Opção de filtro com contagem ("Música (65)"). */
export const FacetSchema = z.object({
  value: z.string().min(1),
  label: z.string().min(1),
  count: z.number().int().min(0),
});
export type Facet = z.infer<typeof FacetSchema>;
