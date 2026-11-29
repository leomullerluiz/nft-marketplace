# SPEC-12 — Favoritos

> Depende de: 11 · Desbloqueia: — (paralelizável com 13)

## Objetivo

Favoritar/desfavoritar NFTs no catálogo, no detalhe e no carrossel, com persistência para o usuário autenticado e **atualização otimista com rollback** (requisito §4 de "pelo menos uma interação"). Inclui a lista de interesse em `/favoritos`, que dá destino coerente ao item "Favoritos" da navegação mobile. Atende §3 e o teste §9.4.

## Contratos

| Método e rota | Resposta |
| --- | --- |
| `GET /me/favorites` | `{ nftIds: string[], items: NftSummary[] }` |
| `PUT /me/favorites/:nftId` | `204` (idempotente) |
| `DELETE /me/favorites/:nftId` | `204` (idempotente) |

401 sem sessão; 404 `NFT_NOT_FOUND`; cenário `favorites-fail` → 500.

## Facade (`src/facades/favorites/`)

```ts
interface FavoritesFacade extends Facade<FavoritesResponse> {
  isFavorite(nftId: string): boolean;
  toggle(nftId: string, nftName: string): Promise<void>;
  pendingIds: Set<string>;
}
```

### Fluxo otimista

```ts
useMutation({
  mutationKey: ['favorites', 'toggle'],
  mutationFn: ({ nftId, next }) => next ? api.favorites.add(nftId) : api.favorites.remove(nftId),
  onMutate: async ({ nftId, next }) => {
    await queryClient.cancelQueries({ queryKey: favoritesKeys.all(userId) });
    const previous = queryClient.getQueryData(favoritesKeys.all(userId));
    queryClient.setQueryData(favoritesKeys.all(userId), (old) => applyToggle(old, nftId, next));
    return { previous };
  },
  onError: (err, { nftName }, ctx) => {
    queryClient.setQueryData(favoritesKeys.all(userId), ctx?.previous);   // rollback
    notify.error(`Não foi possível atualizar os favoritos de ${nftName}.`, { action: { label: 'Tentar novamente', onClick: retry } });
  },
  onSettled: () => queryClient.invalidateQueries({ queryKey: favoritesKeys.all(userId) }),
});
```

- Cliques repetidos no mesmo NFT enquanto há mutation pendente: o último estado desejado vence (serializar por `nftId`: se já existe uma pendente, enfileira só o estado final).
- Visitante: clicar em favoritar abre `?auth=entrar&redirect=<href>` e guarda a intenção em `sessionStorage['kurio:pending-favorite']`; após login, a facade aplica o favorito pendente e anuncia.
- Logout limpa (key está sob `['private', userId]`).

## UI

- Botão coração em `NftCard`, `NftPurchasePanel` (Favoritar/Favoritado) e `MobileTopBar` do detalhe: `aria-pressed`, `aria-label="Favoritar Emerald Ape #042"` / "Remover dos favoritos …"; ícone preenchido + texto no desktop (estado não depende só de cor).
- Anúncio `aria-live`: "Emerald Ape #042 adicionado aos favoritos".
- `/favoritos` (layout de conta): grade de `NftCard` dos favoritos; vazio "Você ainda não favoritou nenhum NFT" + "Explorar catálogo"; remover direto do card (otimista também).

## Storybook

`NftCard` Favorited/NotFavorited/Pending; `FavoriteButton` (Default, Pressed, Pending, Disabled); `Pages/Favorites` (Desktop, Mobile, Empty, MutationFailure com cenário `favorites-fail`).

## Testes unitários

- `facades/favorites/apply-toggle.test.ts`: adiciona/remove sem duplicar; não muta o objeto original.
- `facades/favorites/use-favorites-facade.test.tsx` (MSW node):
  - sucesso: estado muda **antes** da resposta (assert com handler atrasado) e permanece após `invalidate`;
  - falha (`favorites-fail`): estado volta ao anterior, `notify.error` chamado com ação de retry;
  - cliques rápidos (3 toggles) → no fim do processo o servidor tem o estado do último clique e o cache também;
  - visitante: `toggle` não chama API e registra intenção pendente.
- `components/marketplace/catalog/favorite-button.test.tsx`: `aria-pressed` alterna; nome acessível muda.

## Testes E2E

`specs/04-favoritos.spec.ts` (§9.4):

1. Logado como ana: favoritar no catálogo → coração preenchido imediatamente; refresh mantém; aparece em `/favoritos`.
2. Cenário `favorites-fail`: favoritar → estado volta, toast de erro; mudar para `default` e "Tentar novamente" → favoritado.
3. Visitante: favoritar → login → favorito aplicado e de volta à página original.
4. Troca de usuário: favoritos de ana não aparecem para bruno.

## Critérios de aceite

- [ ] Atualização otimista com rollback comprovada por teste unitário e E2E.
- [ ] Persistência por usuário após refresh.
- [ ] Botões com `aria-pressed` e anúncios acessíveis.

## Notas de implementação (28/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Onde fica a lógica | `FavoritesSync` (um por `QueryClient`) faz o otimista, a fila por NFT e o rollback; `useFavoritesFacade` é a interface das telas | Card do catálogo, painel e carrossel do detalhe e a lista veem o mesmo estado e a mesma fila, mesmo em componentes diferentes |
| Fila por NFT | Uma requisição por vez; cliques durante ela só mudam o estado desejado; ao terminar, envia o último. O "inverter" é calculado depois de cancelar buscas em andamento | O último clique vence, inclusive com cliques no mesmo ciclo de eventos |
| Rollback | Volta ao cache de antes da sequência de cliques; toast com "Tentar novamente" reenvia o estado desejado | Comprovado no unitário e no E2E (`favorites-fail`) |
| Visitante | Intenção em `sessionStorage['kurio:pending-favorite']` (expira em 10 min) + `?auth=entrar&redirect=<tela>`; `useApplyPendingFavorite` no `AppShell` aplica ao entrar | Funciona em qualquer tela de volta; um clique esquecido não vira favorito muito depois |
| Nome do botão | Ícone: "Favoritar X" / "Remover X dos favoritos" + `aria-pressed`; com texto: "Favoritar" / "Favoritado" | Como pede a spec; o texto visível também muda (não só cor) |
| Card | Coração no canto também no `compact` (carrossel); contêineres de ação com `z-10` | Com opacidade 0 (antes do hover) o link do card cobria os botões (achado no E2E) |
| Lista `/favoritos` | Cards com `h2` (sob o `h1` da página); vazio com "Explorar catálogo" | Ordem de títulos (axe) |
| Storybook | `parameters.loginAs: 'ana' \| 'bruno'` faz login real na API simulada antes da story | Páginas privadas com sessão de verdade (token) |
