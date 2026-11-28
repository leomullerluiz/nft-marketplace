# SPEC-09 — Sessão e autenticação

> Depende de: 07, 08 · Desbloqueia: 10–18 (favoritos, carrinho do usuário, checkout, conta)

## Objetivo

Cadastro, login, logout, sessão recuperável após refresh, expiração durante a navegação e o checkout com preservação de contexto, troca de usuário sem vazamento de dados, e as telas Login/Cadastro (modal no desktop, tela cheia no mobile). Atende §3 "Conta e sessão" e o eliminatório "exposição de dados entre usuários".

## Contratos usados

`POST /auth/register`, `POST /auth/login`, `GET /auth/session`, `POST /auth/logout` (SPEC-04/06).

## Sessão no cliente

| Item | Decisão |
| --- | --- |
| Transporte | `Authorization: Bearer <token>` |
| Persistência | `localStorage['kurio:session'] = { token, expiresAt, userId }`. Nunca senha. |
| Recuperação após refresh | No bootstrap do router: se há token, `GET /auth/session` (via `ensureQueryData`) antes de resolver rotas privadas; 401 → limpa e segue deslogado |
| Expiração proativa | Timer até `expiresAt` marca a sessão como expirada (com relógio controlável) |
| Expiração reativa | Interceptor 401 `SESSION_EXPIRED` → `sessionBridge.onExpired(href)` |
| Multi-aba | Evento `storage` em `kurio:session` sincroniza logout/login entre abas |

Trade-off a documentar: token em `localStorage` é legível por JS (risco XSS); com backend real, o recomendado é cookie `httpOnly`. Aqui o MSW não emula cookies `httpOnly` de forma realista.

### Estado (`src/facades/session/`)

```ts
type SessionState =
  | { status: 'unknown' }                                     // bootstrap
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: User; expiresAt: string }
  | { status: 'expired'; previousUserId: string; returnTo: string };

interface SessionFacade {
  state: SessionState;
  user: User | null;
  login(input: LoginInput, opts?: { returnTo?: string }): Promise<void>;
  register(input: RegisterInput, opts?: { returnTo?: string }): Promise<void>;
  logout(): Promise<void>;
  pending: { login: boolean; register: boolean; logout: boolean };
}
```

`SessionProvider` envolve o `RouterProvider` e injeta o estado em `router.context.session`; ao mudar, chama `router.invalidate()` para reavaliar guards.

### Limpeza ao sair ou trocar de usuário (`clearPrivateSession()`)

Executada em logout, expiração e login de usuário diferente do anterior:

1. `queryClient.cancelQueries()` e `removeQueries({ queryKey: ['private'] })` e `removeQueries({ queryKey: ['cart'] })`.
2. `realtime.resetSession()` — desconecta o socket, limpa dedupe/versões e listeners da sessão (SPEC-16).
3. Remove rascunhos de checkout e tentativas de pedido de **outro** usuário (`kurio:checkout-*:<userId>`).
4. Gera novo `X-Cart-Token` de visitante (o carrinho do usuário anterior não aparece para o próximo).
5. Anuncia no `LiveRegion` ("Você saiu da sua conta").

### Login

1. `POST /auth/login`.
2. Se havia carrinho de visitante com itens: `POST /cart/merge { guestCartToken }` (SPEC-13), depois descarta o token de visitante.
3. Se o usuário é diferente do `previousUserId` da expiração: `clearPrivateSession()` antes de prosseguir.
4. Navega para `returnTo` (do search `redirect` ou do estado expirado), validado para ser caminho interno (`startsWith('/') && !startsWith('//')`).
5. Toast "Bem-vinda(o) de volta" evitando gênero: "Login realizado".

### Expiração durante a navegação e o checkout

- Em rota pública: mantém a página, mostra toast "Sua sessão expirou" com ação "Entrar" (abre `?auth=entrar`).
- Em rota privada: navega para `/entrar?redirect=<href atual>&motivo=sessao-expirada`; a tela mostra alerta "Sua sessão expirou. Entre novamente para continuar de onde parou."
- Checkout: o formulário de pagamento salva rascunho em `sessionStorage['kurio:checkout-draft:<userId>']` a cada alteração (SPEC-17); após login do mesmo usuário, volta para `/checkout/pagamento` com o rascunho restaurado. Se outro usuário entrar, o rascunho é descartado.

## UI

### `AuthDialog` (desktop/tablet) e tela cheia (mobile)

- Abas "Entrar | Criar conta" (`Tabs`), sincronizadas com `search.auth` ou com a rota.
- Abertura: botão "Entrar" do header adiciona `?auth=entrar&redirect=<href>` à rota atual (a página atual fica ao fundo); `/entrar` e `/cadastro` (acesso direto/guard) renderizam a Home ao fundo no desktop.
- Mobile (< 768): o mesmo conteúdo em tela cheia (Dialog sem bordas, `MobileTopBar` com voltar), wordmark KURIO grande, links "Novo na Kurio? Crie uma conta" / "Já tem uma conta? Entre".
- Fechar (X, Esc, overlay): remove `auth`/`redirect` do search ou volta para `redirect ?? '/'`. Foco retorna ao botão que abriu.
- "Esqueceu a senha?", Google e Facebook: fora do escopo → `aria-disabled` com descrição "Indisponível nesta demonstração" (nunca simulam sucesso).

### Formulários (`react-hook-form` + `zodResolver` com schemas de `contracts/auth.ts`)

| Formulário | Campos | Validação no cliente | Erros da API |
| --- | --- | --- | --- |
| Login | E-mail, Senha (`PasswordInput` com olho) | e-mail válido; senha obrigatória | `INVALID_CREDENTIALS` → alerta no topo do form ("E-mail ou senha incorretos"), foco no alerta |
| Cadastro | Nome de usuário, E-mail, Senha, Confirmar senha | usuário 3–20 `[a-z0-9_]`; senha ≥ 8 com letra, número e símbolo; confirmação igual | `EMAIL_TAKEN`/`USERNAME_TAKEN` → erro no campo + foco; `VALIDATION_ERROR` → `fieldErrors` mapeados com `setError` |

- Validação ao sair do campo e no submit; foco no primeiro campo inválido.
- Botão com `loading` e desabilitado durante o envio (evita duplo envio).
- `autocomplete` corretos (`email`, `current-password`, `new-password`, `username`).

### Header logado

Avatar (ou iniciais) + `DropdownMenu`: Meu perfil, Carteiras, Favoritos, Sair. "Sair" chama `logout()` e navega para `/` se estiver em rota privada.

## Storybook

`Marketplace/Auth/AuthDialog` (SignIn, SignUp, InvalidCredentials, EmailTaken, Submitting, SessionExpiredNotice, Mobile), `LoginForm`, `SignUpForm`, `PasswordInput` (oculto/visível), `SocialLoginButtons` (indisponível). `Pages/Login`, `Pages/SignUp` com MSW.

## Testes unitários

- `facades/session/session-store.test.ts`: transições `unknown → anonymous/authenticated → expired → authenticated`; expiração proativa com `vi.useFakeTimers()` no `expiresAt`.
- `facades/session/clear-private-session.test.ts`: com um QueryClient populado com dados de `ana` (`['private','u-ana',…]`, `['cart','user:u-ana']`) e públicos (`['public',…]`), após a limpeza só restam os públicos; socket recebe `resetSession`; rascunho de checkout de `ana` removido.
- `facades/session/use-session-facade.test.tsx` (MSW node): login bem-sucedido grava sessão e chama merge do carrinho quando há itens de visitante; `INVALID_CREDENTIALS` não grava nada; logout limpa storage.
- `lib/safe-redirect.test.ts`: aceita `/checkout/pagamento?x=1`; rejeita `https://evil.com`, `//evil.com`, `javascript:`.
- `components/marketplace/auth/sign-up-form.test.tsx`: mensagens por campo associadas via `aria-describedby`; senhas diferentes; erro da API `EMAIL_TAKEN` aparece no campo e recebe foco; botão desabilitado durante envio; `axe` sem violações.
- `components/marketplace/auth/auth-dialog.test.tsx`: Esc fecha e devolve foco; Tab fica preso no diálogo.

## Testes E2E (cenário §9.3 e parte do §9.11)

`specs/03-sessao.spec.ts`:

1. Cadastro com sucesso → logado, header mostra o usuário; refresh mantém a sessão.
2. Cadastro com e-mail existente (`signup-conflict`) → erro no campo, foco nele.
3. Login inválido → mensagem; login válido a partir de `/checkout/pagamento` volta para o checkout.
4. Expiração durante navegação (relógio + `mocks.expireSession()`) → aviso; em rota privada, redireciona com `motivo=sessao-expirada` e retorna após login.
5. Expiração durante o checkout → rascunho restaurado após login do mesmo usuário.
6. Logout → rotas privadas redirecionam; dados privados somem (favoritos, carteiras não aparecem).
7. Troca de usuário (ana → logout → bruno): nenhum dado de ana visível (favoritos, carrinho, carteiras, pedido) e eventos de pedido de ana não chegam a bruno.
8. Teclado: abrir diálogo pelo header, navegar pelas abas, Esc fecha e o foco volta ao botão "Entrar".

## Critérios de aceite

- [ ] Sessão sobrevive a refresh; expiração tratada em rota pública, privada e checkout.
- [ ] Nenhum dado privado de um usuário visível para outro (testado).
- [ ] Senha nunca persistida no cliente; no mock só hash.
- [ ] `AuthDialog` com foco preso e retorno de foco.
