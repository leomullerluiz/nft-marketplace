# Kurio — Marketplace de NFTs

Marketplace de NFTs em React + TypeScript com TanStack Router, TanStack Query, Axios, Socket.IO, Tailwind CSS, shadcn/ui, MSW, Playwright e Lighthouse.

> README provisório. A versão completa (credenciais fictícias, cenários de mock, fluxos de falha) é escrita na [SPEC-22](doc/specs/22-deploy-e-documentacao.md).

## Documentação do projeto

- [Descritivo do projeto](doc/descritivo-do-projeto.md): requisitos e critérios de avaliação.
- [Descritivo da interface](doc/descritivo-interface-kurio.md): Figma, tokens e componentes.
- [Specs de implementação](doc/specs/00-visao-geral-e-convencoes.md): arquitetura (padrão Facade), convenções e ordem de implementação.

## Requisitos

- Node.js 22.12+ (versão de referência em `.nvmrc`)
- npm

## Setup

```sh
npm ci
npx playwright install chromium   # necessário para testes E2E
```

Variáveis de ambiente estão documentadas em [.env.example](.env.example). Os arquivos `.env.development`, `.env.demo` e `.env.test` já trazem os valores de cada modo; para sobrescrever localmente, crie um `.env.local`.

## Comandos

| Comando                           | O que faz                                                                |
| --------------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`                     | Servidor de desenvolvimento com mocks (http://localhost:8080)            |
| `npm run build`                   | Typecheck + build de produção                                            |
| `npm run build:demo`              | Build de demonstração (mocks ligados), usado no deploy e no Lighthouse   |
| `npm run preview`                 | Serve o build em http://localhost:4173                                   |
| `npm run typecheck`               | Verificação de tipos (modo estrito)                                      |
| `npm run lint`                    | ESLint, incluindo as fronteiras entre camadas                            |
| `npm run format` / `format:check` | Prettier                                                                 |
| `npm run storybook`               | Storybook em http://localhost:6006 (design system, docs e telas)         |
| `npm run build-storybook`         | Storybook estático em `storybook-static/`                                |
| `npm test`                        | Vitest em modo watch (unitários + stories)                               |
| `npm run test:unit`               | Testes unitários (jsdom)                                                 |
| `npm run test:coverage`           | Testes unitários com cobertura (`coverage/index.html`)                   |
| `npm run test:stories`            | Cada story como teste em Chromium: render, `play` e acessibilidade (axe) |
| `npm run test:e2e`                | Playwright (a partir da SPEC-08)                                         |
| `npm run msw:init`                | Gera o service worker do MSW em `public/`                                |

O comando de auditoria Lighthouse entra na SPEC-21. `test:stories` e `test:e2e` precisam do
Chromium do Playwright (`npx playwright install chromium`).
