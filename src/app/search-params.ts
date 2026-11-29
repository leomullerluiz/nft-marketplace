/**
 * Search params das rotas (URL em pt-BR). Valores inválidos nunca quebram a
 * tela: caem no padrão (`.catch`). Listas trafegam como CSV
 * (`?colecoes=arte-digital,musica`), ver `parseSearch`/`stringifySearch`.
 */
import { z } from 'zod';
import { EditionIdSchema, NetworkSchema } from '@/contracts';
import { EthStringSchema, parseEthInput } from '@/lib/eth';
import { isSafeRedirect } from '@/lib/safe-redirect';

/** Lista em CSV na URL → array; aceita também array (navegação programática). */
function csvList<T extends z.ZodType<string>>(item: T) {
  return z.preprocess(
    (value) =>
      typeof value === 'string'
        ? value
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean)
        : value,
    z.array(item),
  );
}

const RedirectSchema = z.string().refine(isSafeRedirect).optional().catch(undefined);

/** Preço digitado ("0,02" ou "0.02") → EthString canônico; inválido some. */
const PriceParamSchema = z
  .preprocess(
    (value) =>
      typeof value === 'string' || typeof value === 'number'
        ? (parseEthInput(String(value)) ?? undefined)
        : undefined,
    EthStringSchema.optional(),
  )
  .catch(undefined);

export const AUTH_DIALOGS = ['entrar', 'cadastro'] as const;

/** Herdado por todas as rotas: `?auth=entrar` abre o diálogo de login sobre a tela atual (SPEC-09). */
export const rootSearchSchema = z.object({
  auth: z.enum(AUTH_DIALOGS).optional().catch(undefined),
  redirect: RedirectSchema,
});

export const CATALOG_TABS = ['todos', 'novos', 'em-alta'] as const;
export const CATALOG_SORTS = ['recentes', 'menor-preco', 'maior-preco', 'populares'] as const;

export const CATALOG_SEARCH_DEFAULTS = {
  colecoes: [] as string[],
  redes: [] as Array<z.infer<typeof NetworkSchema>>,
  aba: 'todos' as (typeof CATALOG_TABS)[number],
  ordem: 'recentes' as (typeof CATALOG_SORTS)[number],
  pagina: 1,
};

/** Catálogo (`/`): busca, filtros combináveis, aba, ordenação e página (SPEC-10). */
export const catalogSearchSchema = z.object({
  busca: z.string().trim().max(60).optional().catch(undefined),
  colecoes: csvList(z.string().regex(/^[a-z0-9-]+$/))
    .default(CATALOG_SEARCH_DEFAULTS.colecoes)
    .catch(CATALOG_SEARCH_DEFAULTS.colecoes),
  redes: csvList(NetworkSchema)
    .default(CATALOG_SEARCH_DEFAULTS.redes)
    .catch(CATALOG_SEARCH_DEFAULTS.redes),
  min: PriceParamSchema,
  max: PriceParamSchema,
  aba: z.enum(CATALOG_TABS).default(CATALOG_SEARCH_DEFAULTS.aba).catch(CATALOG_SEARCH_DEFAULTS.aba),
  ordem: z
    .enum(CATALOG_SORTS)
    .default(CATALOG_SEARCH_DEFAULTS.ordem)
    .catch(CATALOG_SEARCH_DEFAULTS.ordem),
  pagina: z.coerce
    .number()
    .int()
    .min(1)
    .default(CATALOG_SEARCH_DEFAULTS.pagina)
    .catch(CATALOG_SEARCH_DEFAULTS.pagina),
});
export type CatalogSearch = z.infer<typeof catalogSearchSchema>;

/** Detalhe (`/nft/:id`): edição selecionada (link direto e refresh). */
export const nftSearchSchema = z.object({
  edicao: EditionIdSchema.optional().catch(undefined),
});

export const loginSearchSchema = z.object({
  redirect: RedirectSchema,
  motivo: z.enum(['sessao-expirada']).optional().catch(undefined),
});

export const signUpSearchSchema = z.object({
  redirect: RedirectSchema,
});

/** Lê a query string sem converter tipos: os schemas acima convertem cada campo. */
export function parseSearchValue(value: string): string {
  return value;
}

/** Listas viram CSV; objetos (raro) viram JSON; o resto segue como está. */
export function stringifySearchValue(value: unknown): string {
  if (Array.isArray(value)) return value.join(',');
  return JSON.stringify(value);
}
