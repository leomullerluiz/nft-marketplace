import { useMutation } from '@tanstack/react-query';
import { api } from '@/services/api';
import { normalizeError } from '@/services/http';

export type NewsletterStatus = 'idle' | 'pending' | 'success' | 'error';

export interface NewsletterFacade {
  status: NewsletterStatus;
  /** Mensagem para o campo quando o envio falha (ex.: e-mail inválido). */
  errorMessage: string | null;
  subscribe(email: string): Promise<void>;
}

/**
 * Inscrição na newsletter do rodapé (`POST /newsletter`). O resultado aparece
 * no próprio formulário (região `status`), sem toast: um único anúncio.
 */
export function useNewsletterFacade(): NewsletterFacade {
  const mutation = useMutation({
    mutationFn: (email: string) => api.newsletter.subscribe({ email }),
  });
  const error = mutation.error ? normalizeError(mutation.error) : null;

  return {
    status: mutation.isPending
      ? 'pending'
      : mutation.isSuccess
        ? 'success'
        : mutation.isError
          ? 'error'
          : 'idle',
    errorMessage: error ? (error.fieldErrors.email?.[0] ?? error.message) : null,
    subscribe: async (email) => {
      await mutation.mutateAsync(email).catch(() => undefined);
    },
  };
}
