/**
 * Substituto do `tldts` no bundle (alias em vite.config.ts, SPEC-21).
 *
 * O MSW usa o `tough-cookie` para emular cookies, e ele só chama `getDomain`
 * do `tldts` para validar o domínio de um cookie. O `tldts` traz a lista
 * completa de sufixos públicos (~110 KB gzip, mais da metade do chunk do MSW).
 * A Kurio não usa cookies (token no header `Authorization`, carrinho no
 * `X-Cart-Token`), então basta a aproximação "dois últimos rótulos".
 */
export function getDomain(hostname: string): string | null {
  const labels = hostname.toLowerCase().replace(/\.$/, '').split('.').filter(Boolean);
  if (labels.length < 2) return null;
  return labels.slice(-2).join('.');
}
