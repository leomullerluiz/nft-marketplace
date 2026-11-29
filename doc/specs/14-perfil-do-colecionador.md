# SPEC-14 — Perfil do colecionador

> Depende de: 09 · Desbloqueia: 15 (layout de conta compartilhado)

## Objetivo

Layout de conta (`AccountSidebar`) e tela de perfil com edição de dados, avatar e alteração de senha, com validação no cliente e erros da API, persistindo após refresh. Funciona em mobile mesmo sem frame. Atende §3 "Perfil", §9.8 (parte).

## Contratos

| Método e rota | Corpo | Resposta / erros |
| --- | --- | --- |
| `GET /me/profile` | — | `Profile { displayName, username, email, ensName, walletNickname, avatarUrl, version, updatedAt }` |
| `PATCH /me/profile` | campos editáveis + `version` | `Profile`; 422 `VALIDATION_ERROR` (`fieldErrors`); 409 `USERNAME_TAKEN`/`EMAIL_TAKEN`; 409 `VERSION_CONFLICT` se `version` antiga |
| `PUT /me/avatar` | `multipart/form-data` (`file`) | `{ avatarUrl }`; 422 tipo (png/jpg/webp) ou tamanho (> 2 MB) |
| `DELETE /me/avatar` | — | `204` |
| `POST /me/password` | `{ currentPassword, newPassword }` | `204`; 422 `CURRENT_PASSWORD_INVALID`; 422 `VALIDATION_ERROR` (nova igual à atual, fraca) |

O mock guarda o avatar como data URL no banco (persistido). Trocar senha revoga outras sessões do usuário, mantém a atual.

## Layout de conta (`_auth/_conta.tsx`)

- Desktop: `AccountSidebar` (~230px) com "Meu perfil": Dados do perfil, Carteiras, Lista de interesse (favoritos), Atividade, Ofertas, Arquivos baixados, Suporte, Sair. Item ativo com barra lateral Primary e `aria-current="page"`. Atividade, Ofertas, Arquivos baixados e Suporte estão fora do escopo → `aria-disabled` + "Indisponível nesta demonstração".
- Mobile/tablet: navegação de conta vira lista horizontal rolável no topo; formulário em 1 coluna.
- Header logado, nenhum item de nav ativo; sem footer (como no Figma).

## Facade (`src/facades/profile/`)

```ts
interface ProfileFacade extends Facade<Profile> {
  update(input: UpdateProfileInput): Promise<Profile>;    // erros de campo retornados para setError
  uploadAvatar(file: File): Promise<void>;                 // preview local imediato (objectURL) + rollback em erro
  removeAvatar(): Promise<void>;
  changePassword(input: ChangePasswordInput): Promise<void>;
  pending: { update: boolean; avatar: boolean; password: boolean };
}
```

- `update`: `setQueryData` com a resposta; se `username`/`displayName` mudarem, atualiza também o `user` da sessão (header).
- Avatar: preview otimista; em falha volta ao anterior e mostra erro; libera `objectURL` no unmount.
- `VERSION_CONFLICT`: refetch e aviso "Seu perfil foi alterado em outra aba. Revise e salve novamente."

## UI

Formulário "Perfil do colecionador" (2 colunas no desktop):

| Campo | Regra |
| --- | --- |
| Nome de exibição* | 2–40 caracteres |
| Nome de usuário* | 3–20, `[a-z0-9_]`, único |
| E-mail* | válido, único |
| Nome ENS* | `EnsInput`: input + sufixo fixo `.eth` (comentário #18), 3–32 `[a-z0-9-]` |
| Apelido da carteira* | 2–30 |
| Avatar | `AvatarUploader`: Alterar (input file acessível, aceita png/jpg/webp ≤ 2MB), Remover; fallback com iniciais |

Seção "Alterar senha" (formulário separado, botão próprio): Senha atual, Nova senha, Confirmar nova senha (`PasswordInput`), com indicador de requisitos em texto (não só cor).

- Botão "Salvar" desabilitado sem alterações (`isDirty`); `loading` durante envio.
- Sucesso: toast + anúncio "Perfil atualizado"; formulário resetado com os valores salvos.
- Sair da página com alterações não salvas: `useBlocker` do router com confirmação.
- Skeleton do formulário no carregamento.

## Storybook

`AvatarUploader` (WithImage, Empty, Uploading, InvalidFile), `EnsInput`, `PasswordInput`, `PasswordChangeForm` (Default, CurrentInvalid, Weak), `CollectorProfileForm` (Default, FieldErrors, Submitting), `AccountSidebar` (Profile ativo, Mobile). `Pages/Profile`: Desktop, Mobile, Loading.

## Testes unitários

- `contracts/profile.test.ts`: regras de cada campo (incluindo ENS sem `.eth` digitado e normalização para minúsculas).
- `facades/profile/use-profile-facade.test.tsx` (MSW node): `update` atualiza cache e usuário da sessão; `USERNAME_TAKEN` retorna erro de campo; avatar com falha faz rollback do preview e revoga `objectURL`; `changePassword` com senha atual errada → `CURRENT_PASSWORD_INVALID`.
- `components/marketplace/account/avatar-uploader.test.tsx`: rejeita tipo/tamanho no cliente com mensagem; input de arquivo tem label; Remover chama callback.
- `components/marketplace/account/password-change-form.test.tsx`: confirmação diferente; requisitos anunciados; erros da API mapeados para o campo correto.

## Testes E2E

`specs/08-conta.spec.ts` (parte perfil, §9.8):

1. Editar nome de exibição → refresh mantém; header reflete.
2. Nome de usuário já usado (de bruno) → erro no campo com foco.
3. Avatar: enviar PNG válido → aparece; arquivo `.gif`/grande → erro; remover → iniciais.
4. Senha: atual errada → erro; válida → sucesso; logout e login com a nova senha funciona.
5. `@mobile` e `@responsive`: formulário em 1 coluna, sem overflow horizontal.

## Critérios de aceite

- [ ] Alterações persistem após refresh.
- [ ] Erros de validação do cliente e da API associados aos campos.
- [ ] Senha nunca exibida/armazenada em claro; formulário de senha limpa os campos após sucesso.

## Notas de implementação (29/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Header após salvar | `SessionStore.updateUser` + `controller.updateUser` (revalida o router) | Nome e avatar do header mudam sem novo login |
| Resultado das ações | `update`/`changePassword` devolvem `{ ok, error }` com `fieldErrors` por campo | Mesmo padrão da sessão: o formulário marca o campo e move o foco |
| Conflito de versão | `VERSION_CONFLICT` → revalida e avisa; o formulário recomeça dos valores atuais (`key` = versão) | "Revise e salve novamente" com os dados reais |
| Avatar | Validação de tipo/tamanho no cliente; preview com `objectURL` durante o envio, revogado no fim e no desmonte; falha volta à imagem anterior | Sem vazamento de memória e sem estado falso |
| Iniciais após remover | `Avatar` remonta quando a imagem muda | O Radix mantinha o estado "imagem carregada" e as iniciais não voltavam (achado no E2E) |
| Upload nos testes unitários | O sucesso do upload usa resposta simulada no handler do teste; o envio real fica no E2E | No jsdom o arquivo se perde na conversão do multipart (já documentado na SPEC-05) |
| Sair com alterações | `useBlocker` com diálogo próprio ("Sair sem salvar?") e aviso do navegador ao fechar a aba | Confirmação acessível em vez de `window.confirm` |
| ENS | Campo com sufixo `.eth` fixo; regra de 3–63 caracteres com subdomínio (SPEC-04) | O Figma usa "nova.kurio.eth"; a spec cita 3–32 sem subdomínio |
| Sair | Botão "Sair" da navegação da conta ligado ao logout | Antes não aparecia (sem callback) |
| Requisitos de senha | Componente `PasswordRequirements` compartilhado entre cadastro e troca de senha | Mesmo texto e regra nos dois lugares |
