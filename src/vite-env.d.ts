/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_SOCKET_URL?: string;
  readonly VITE_HTTP_TIMEOUT_MS?: string;
  readonly VITE_ENABLE_MOCKS?: string;
  readonly VITE_MOCK_SCENARIO?: string;
  readonly VITE_MOCK_SEED?: string;
  readonly VITE_MOCK_LATENCY?: string;
  readonly VITE_ENABLE_MOCK_PANEL?: string;
  /** Definida pelo Storybook (.storybook/main.ts) para esconder os devtools. */
  readonly VITE_DISABLE_DEVTOOLS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
