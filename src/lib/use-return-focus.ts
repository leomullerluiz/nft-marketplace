import { useRef } from 'react';

/**
 * Diálogos abertos por estado (sem `DialogTrigger`) não devolvem o foco
 * sozinhos: guarda quem tinha o foco ao abrir e volta para ele ao fechar.
 * `fallback`: alvo quando quem abriu sumiu (item de menu, linha removida).
 * Espalhe o retorno no `DialogContent`/`AlertDialogContent`/`DrawerContent`.
 */
export function useReturnFocus(fallback?: () => HTMLElement | null | undefined) {
  const opener = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      const active = document.activeElement;
      opener.current =
        active instanceof HTMLElement &&
        active !== document.body &&
        !active.closest('[role="menu"]')
          ? active
          : null;
    },
    onCloseAutoFocus: (event: Event) => {
      const target = opener.current?.isConnected ? opener.current : fallback?.();
      if (!target) return;
      event.preventDefault();
      target.focus();
    },
  };
}
