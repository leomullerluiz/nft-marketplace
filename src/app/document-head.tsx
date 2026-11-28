/**
 * Título e metas por rota (`head` de cada rota) e foco após navegação.
 *
 * O `HeadContent` do TanStack Router renderiza `<title>` onde for colocado; no
 * React 18 isso fica no body e não altera a aba. Aqui aplicamos o `head` das
 * rotas ativas direto no `document` (a rota mais profunda vence).
 */
import { useRouter, useRouterState } from '@tanstack/react-router';
import { useEffect } from 'react';
import { announce } from '@/lib/announce';

export const DEFAULT_TITLE = 'Kurio — Marketplace de NFTs';

type MetaEntry = { title?: string; name?: string; content?: string } | undefined;

function pickHead(metas: MetaEntry[][]) {
  let title: string | undefined;
  const named = new Map<string, string>();
  for (const routeMeta of metas) {
    for (const entry of routeMeta) {
      if (!entry) continue;
      if (entry.title) title = entry.title;
      if (entry.name && entry.content !== undefined) named.set(entry.name, entry.content);
    }
  }
  return { title: title ?? DEFAULT_TITLE, named };
}

function setNamedMeta(name: string, content: string | undefined): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (content === undefined) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement('meta');
    element.name = name;
    document.head.appendChild(element);
  }
  element.content = content;
}

/** Aplica o `head` das rotas ativas no documento. */
export function useDocumentHead(): void {
  const metas = useRouterState({
    select: (state) => state.matches.map((match) => (match.meta ?? []) as MetaEntry[]),
    structuralSharing: true,
  });
  const { title, named } = pickHead(metas);
  const description = named.get('description');
  const robots = named.get('robots');

  useEffect(() => {
    document.title = title;
    setNamedMeta('description', description);
    setNamedMeta('robots', robots);
  }, [title, description, robots]);
}

/**
 * Após navegar para outra página (não em mudança só de search params), move o
 * foco para o `<h1>` do conteúdo e anuncia o novo título. Com um diálogo
 * aberto (ex.: `/entrar`), o foco fica no diálogo e só o título é anunciado.
 */
export function useRouteFocus(): void {
  const router = useRouter();
  useEffect(
    () =>
      router.subscribe('onResolved', (event) => {
        if (!event.fromLocation || !event.pathChanged) return;
        requestAnimationFrame(() => {
          const dialogOpen = document.querySelector('[role="dialog"][data-state="open"]');
          const heading = document.querySelector<HTMLElement>('#conteudo h1');
          if (heading && !dialogOpen) {
            if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
            heading.focus();
          }
          announce(document.title);
        });
      }),
    [router],
  );
}
