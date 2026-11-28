/**
 * URLs do diálogo de login sobre a tela atual: `?auth=entrar|cadastro` abre o
 * diálogo e `?redirect=` guarda para onde voltar após entrar.
 *
 * A query string é manipulada por partes, sem `URLSearchParams`: reserializar
 * trocaria `%20` por `+`, que o router não lê como espaço.
 */
export type AuthDialogParam = 'entrar' | 'cadastro';

const AUTH_PARAMS = new Set(['auth', 'redirect']);

function split(href: string) {
  const hashIndex = href.indexOf('#');
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : '';
  const beforeHash = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
  const queryIndex = beforeHash.indexOf('?');
  const pathname = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  const query = queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : '';
  return { pathname, params: query ? query.split('&') : [], hash };
}

function join(pathname: string, params: string[], hash: string): string {
  return `${pathname}${params.length ? `?${params.join('&')}` : ''}${hash}`;
}

/** Caminho sem os parâmetros do diálogo (`auth`, `redirect`). */
export function withoutAuthParams(href: string): string {
  const { pathname, params, hash } = split(href);
  const kept = params.filter((param) => !AUTH_PARAMS.has(param.split('=')[0] ?? ''));
  return join(pathname, kept, hash);
}

/** Mesmo caminho com o diálogo aberto; após entrar, volta para ele (ou para `redirectTo`). */
export function withAuthDialog(href: string, tab: AuthDialogParam, redirectTo?: string): string {
  const target = withoutAuthParams(href);
  const { pathname, params, hash } = split(target);
  const back = encodeURIComponent(redirectTo ?? target);
  return join(pathname, [...params, `auth=${tab}`, `redirect=${back}`], hash);
}
