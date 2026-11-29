import type { Preview } from '@storybook/react-vite';
import { setupWorker } from 'msw/browser';
import { mswLoader } from 'msw-storybook-addon/csf3';
import '@/styles/fonts';
import '@/index.css';
import { LiveRegion } from '@/components/ui/live-region';
import { Toaster } from '@/components/ui/sonner';
import { handlers } from '@/mocks/handlers';
import { loginLoader } from './decorators/with-login';
import { mockScenarioLoader } from './decorators/with-mock-scenario';
import { queryClientLoader, withQueryClient } from './decorators/with-query-client';
import { withRouter } from './decorators/with-router';
import { kurioTheme } from './theme';
import { kurioViewports } from './viewports';

/**
 * MSW com os mesmos handlers da aplicação (src/mocks). Como handlers iniciais
 * do worker, valem para todas as stories e sobrevivem ao reset entre elas.
 * Variações por story usam `parameters.mockScenario`, não handlers avulsos
 * (respostas fictícias só existem em src/mocks).
 */
const startStorybookWorker = async () => {
  const worker = setupWorker(...handlers);
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
  return worker;
};

const preview: Preview = {
  // Ordem importa: o cenário é aplicado antes de o MSW e as queries rodarem.
  // `loginLoader` depois do MSW: o login passa pela API simulada.
  loaders: [mockScenarioLoader, mswLoader(startStorybookWorker), queryClientLoader, loginLoader],
  decorators: [
    (Story) => (
      <>
        <Story />
        <Toaster />
        <LiveRegion />
      </>
    ),
    withRouter, // router em memória envolve a story...
    withQueryClient, // ...dentro do QueryClientProvider (decorators de baixo ficam por fora)
  ],
  parameters: {
    layout: 'padded',
    backgrounds: { disable: true }, // o fundo vem do body (Ink), como no app
    docs: { theme: kurioTheme },
    a11y: { test: 'error' }, // violação de acessibilidade quebra o teste da story
    viewport: { options: kurioViewports },
    controls: { matchers: { color: /(background|color)$/i } },
  },
  tags: ['autodocs'],
};

export default preview;
