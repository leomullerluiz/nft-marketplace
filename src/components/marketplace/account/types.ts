/** Resultado do envio de um formulário de conta (erros por campo da API). */
export type AccountSubmitResult =
  { ok: true } | { ok: false; message?: string; fieldErrors?: Partial<Record<string, string>> };
