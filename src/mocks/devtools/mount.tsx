import { createRoot } from 'react-dom/client';
import { MockPanel } from './mock-panel';

/** Monta o painel numa raiz React separada da aplicação. */
export function mountMockPanel(): void {
  const container = document.createElement('div');
  container.id = 'kurio-mock-panel';
  document.body.appendChild(container);
  createRoot(container).render(<MockPanel />);
}
