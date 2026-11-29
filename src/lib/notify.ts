/**
 * Feedback de mutations e eventos, disparado pelas facades.
 *
 * - `notify.success/error/info/warning`: toast visível. O `<Toaster>` do sonner
 *   já é uma região `aria-live`, então o toast é anunciado sozinho; não
 *   repetimos no `LiveRegion` (evita leitura duplicada).
 * - `notify.announce`: só para leitores de tela, sem toast (ex.: "60 NFTs
 *   encontrados"). Use `assertive` apenas para erro que bloqueia a tarefa.
 */
import { toast } from 'sonner';
import { announce, type Politeness } from './announce';

export interface NotifyAction {
  label: string;
  onClick: () => void;
}

export interface NotifyOptions {
  description?: string;
  action?: NotifyAction;
  /** Id estável: repetir o mesmo id atualiza o toast em vez de empilhar. */
  id?: string;
  /** Tempo na tela (ms). */
  duration?: number;
}

function show(
  kind: 'success' | 'error' | 'info' | 'warning',
  message: string,
  options?: NotifyOptions,
) {
  return toast[kind](message, {
    description: options?.description,
    id: options?.id,
    duration: options?.duration,
    action: options?.action
      ? { label: options.action.label, onClick: options.action.onClick }
      : undefined,
  });
}

export const notify = {
  success: (message: string, options?: NotifyOptions) => show('success', message, options),
  error: (message: string, options?: NotifyOptions) => show('error', message, options),
  info: (message: string, options?: NotifyOptions) => show('info', message, options),
  warning: (message: string, options?: NotifyOptions) => show('warning', message, options),
  announce: (message: string, politeness: Politeness = 'polite') => announce(message, politeness),
  dismiss: (id?: string) => toast.dismiss(id),
};
