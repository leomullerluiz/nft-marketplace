import { normalizeError, type AppError } from '@/services/http';

/** Estado de uma área da tela dependente de dados (§4). */
export type ViewState = 'loading' | 'empty' | 'error' | 'success';

/** Forma comum de toda facade de leitura. */
export interface Facade<TData> {
  data: TData | undefined;
  view: ViewState;
  /** Atualização em segundo plano com dados já em tela (sem skeleton). */
  isRefreshing: boolean;
  /** Preenchido também quando há dados anteriores (aviso não bloqueante). */
  error: AppError | null;
  retry: () => void;
}

/** O mínimo de um `UseQueryResult` que a regra precisa (facilita testes). */
export interface QueryLike<TData> {
  data: TData | undefined;
  isPending: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: () => unknown;
}

/**
 * Regra única de estado de view:
 * - sem dado + erro → `error`; sem dado → `loading`
 * - com dado vazio (`isEmpty`) → `empty`; com dado → `success`
 *   (erro com dado anterior continua `success`; o erro vem em `Facade.error`)
 */
export function toViewState<TData>(
  query: Pick<QueryLike<TData>, 'data' | 'error'>,
  isEmpty?: (data: TData) => boolean,
): ViewState {
  if (query.data === undefined) return query.error ? 'error' : 'loading';
  if (isEmpty?.(query.data)) return 'empty';
  return 'success';
}

export function toFacadeState<TData>(
  query: QueryLike<TData>,
  isEmpty?: (data: TData) => boolean,
): Facade<TData> {
  return {
    data: query.data,
    view: toViewState(query, isEmpty),
    isRefreshing: query.isFetching && !query.isPending,
    error: query.error ? normalizeError(query.error) : null,
    retry: () => {
      void query.refetch();
    },
  };
}
