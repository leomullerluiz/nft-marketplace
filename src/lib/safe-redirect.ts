/**
 * Destino de retorno após login (`?redirect=`): só caminhos internos.
 * Bloqueia redirecionamento aberto (`//evil.com`, `https://…`, `javascript:`).
 */
export function isSafeRedirect(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048) return false;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return false;
  // Caracteres de controle podem disfarçar o destino em alguns navegadores.
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return false;
  }
  return true;
}

export function safeRedirect(value: unknown, fallback = '/'): string {
  return isSafeRedirect(value) ? value : fallback;
}
