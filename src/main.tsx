import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProviders } from '@/app/providers';
import { env } from '@/lib/env';
import '@/styles/fonts';
import './index.css';

async function bootstrap() {
  if (env.VITE_ENABLE_MOCKS) {
    // Import dinâmico: os mocks ficam em um chunk separado do bundle principal.
    const { startMocks } = await import('./mocks/browser');
    await startMocks();
  }

  const container = document.getElementById('root');
  if (!container) throw new Error('Elemento #root não encontrado no index.html.');

  createRoot(container).render(
    <StrictMode>
      <AppProviders />
    </StrictMode>,
  );

  if (env.VITE_ENABLE_MOCKS && env.VITE_ENABLE_MOCK_PANEL) {
    // Painel de cenários em raiz própria (chunk separado, fora do app).
    const { mountMockPanel } = await import('./mocks/devtools/mount');
    mountMockPanel();
  }
}

void bootstrap();
