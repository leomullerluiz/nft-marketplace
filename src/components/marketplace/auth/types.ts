/**
 * Resultado do envio entregue ao formulário pela página (que fala com a
 * facade). O formulário mostra os erros e move o foco; não conhece a API.
 */
export type AuthSubmitResult =
  | { ok: true }
  | {
      ok: false;
      /** Erro geral, exibido em alerta no topo do formulário. */
      message?: string;
      /** Erros por campo (ex.: `{ email: 'Este e-mail já está cadastrado' }`). */
      fieldErrors?: Partial<Record<string, string>>;
    };
