import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Fronteiras entre camadas (SPEC-00 §2): a UI só conversa com facades.
 * Cada bloco restringe o que uma pasta pode importar.
 */
const restrict = (patterns) => ({ 'no-restricted-imports': ['error', { patterns }] });

const NO_HTTP = {
  group: ['axios', '@/services', '@/services/*'],
  message: 'A UI acessa dados só por facades (@/facades).',
};
const NO_QUERY = {
  group: ['@tanstack/react-query'],
  message: 'React Query fica dentro das facades.',
};
const NO_MOCKS = {
  group: ['@/mocks', '@/mocks/*'],
  message: 'Mocks só interceptam a rede; o app não os importa.',
};
const NO_FACADES = {
  group: ['@/facades', '@/facades/*'],
  message: 'Componentes de apresentação recebem dados por props.',
};
const NO_UI = {
  group: ['@/components/*', '@/pages/*'],
  message: 'Esta camada não conhece a interface.',
};
const NO_STATE = {
  group: ['@/facades/*', '@/realtime', '@/realtime/*'],
  message: 'Esta camada não conhece estado da aplicação.',
};
const NO_APP = {
  group: ['@/services', '@/services/*'],
  message: 'Mocks não usam o cliente HTTP da aplicação.',
};

export default tseslint.config(
  {
    ignores: [
      'dist',
      'coverage',
      'playwright-report',
      'test-results',
      'storybook-static',
      '.lighthouseci',
      'public/mockServiceWorker.js',
      'src/routeTree.gen.ts',
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    // Rotas file-based exportam `Route` e componentes no mesmo arquivo.
    files: ['src/routes/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    // shadcn/ui exporta variantes (cva) junto dos componentes; stories e config do
    // Storybook exportam metadados e decorators (fast refresh não se aplica).
    files: [
      'src/components/ui/**/*.tsx',
      '**/*.stories.tsx',
      '.storybook/**/*.tsx',
      'src/test/**/*.tsx',
    ],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    files: ['src/components/**/*.{ts,tsx}'],
    rules: restrict([NO_HTTP, NO_QUERY, NO_MOCKS, NO_FACADES]),
  },
  { files: ['src/pages/**/*.{ts,tsx}'], rules: restrict([NO_HTTP, NO_QUERY, NO_MOCKS]) },
  { files: ['src/routes/**/*.{ts,tsx}'], rules: restrict([NO_HTTP, NO_MOCKS]) },
  {
    files: ['src/facades/**/*.{ts,tsx}'],
    rules: restrict([
      NO_UI,
      NO_MOCKS,
      { group: ['axios'], message: 'Facades chamam a API via `api` (@/services/api).' },
    ]),
  },
  { files: ['src/services/**/*.{ts,tsx}'], rules: restrict([NO_UI, NO_STATE, NO_MOCKS]) },
  {
    files: ['src/contracts/**/*.{ts,tsx}', 'src/lib/**/*.{ts,tsx}'],
    rules: restrict([NO_UI, NO_STATE, NO_HTTP, NO_MOCKS]),
  },
  { files: ['src/mocks/**/*.{ts,tsx}'], rules: restrict([NO_UI, NO_STATE, NO_APP]) },
  {
    // O painel de cenários é UI de desenvolvimento: usa os primitivos visuais,
    // mas continua sem acesso a facades, services ou estado do app.
    files: ['src/mocks/devtools/**/*.{ts,tsx}'],
    rules: restrict([
      NO_STATE,
      NO_APP,
      {
        group: ['@/pages/*', '@/components/marketplace/*', '@/components/layout/*'],
        message: 'Painel usa só primitivos de @/components/ui.',
      },
    ]),
  },
  {
    // Todo HTTP da aplicação passa pelo cliente Axios (SPEC-05).
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/mocks/**', 'src/**/*.test.{ts,tsx}', 'src/test/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Use o cliente `http` (Axios) de @/services/http.' },
        { name: 'XMLHttpRequest', message: 'Use o cliente `http` (Axios) de @/services/http.' },
      ],
    },
  },
  {
    // Testes podem montar qualquer camada.
    files: ['src/**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // E2E: código Node (Playwright) com funções serializadas para a página.
    files: ['tests/e2e/**/*.ts'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { 'react-hooks/rules-of-hooks': 'off' },
  },
  {
    files: ['*.config.{js,ts}', 'scripts/**/*.{js,mjs,ts}'],
    languageOptions: { globals: globals.node },
  },
);
