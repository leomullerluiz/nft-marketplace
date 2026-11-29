/**
 * Serialização e hash estáveis: objetos equivalentes (mesmas chaves e
 * valores, em qualquer ordem) geram o mesmo texto e o mesmo hash. Usados no
 * hash do corpo do pedido (idempotência) e da cotação simulada.
 */

/** Hash FNV-1a de 32 bits em hex: estável entre execuções (cotação, payload de pedido). */
export function stableHash(value: unknown): string {
  const text = typeof value === 'string' ? value : canonicalJson(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** JSON com chaves ordenadas: objetos equivalentes geram o mesmo texto. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}
