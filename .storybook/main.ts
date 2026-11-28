import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: [
    '../src/**/*.mdx',
    '../src/**/*.stories.@(ts|tsx)',
    // Stories de infraestrutura (decorators, MSW): não são componentes do app.
    './infra/**/*.stories.@(ts|tsx)',
  ],
  addons: [
    '@storybook/addon-docs',
    '@storybook/addon-a11y',
    '@storybook/addon-vitest',
    'msw-storybook-addon',
  ],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  // public/ traz o mockServiceWorker.js usado pelo msw-storybook-addon.
  staticDirs: ['../public'],
  core: {
    disableTelemetry: true,
  },
  viteFinal: (viteConfig) => ({
    ...viteConfig,
    define: {
      ...viteConfig.define,
      // Devtools do router/query não aparecem no canvas das stories.
      'import.meta.env.VITE_DISABLE_DEVTOOLS': JSON.stringify('true'),
    },
  }),
};

export default config;
