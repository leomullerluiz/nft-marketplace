import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProviders } from '@/app/providers';
import { env } from '@/lib/env';
import { afterStartup, setStartupGate } from '@/lib/startup-gate';
import '@/styles/fonts';
import './index.css';

async function bootstrap() {
  if (env.VITE_ENABLE_MOCKS) {
    // Import dinâmico (chunk separado) e sem bloquear o render: a tela pinta
    // enquanto o Service Worker registra; HTTP e socket esperam a porta (SPEC-21).
    setStartupGate(import('./mocks/browser').then(({ startMocks }) => startMocks()));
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
    await afterStartup();
    const { mountMockPanel } = await import('./mocks/devtools/mount');
    mountMockPanel();
  }
}

void bootstrap();
