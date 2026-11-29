# SPEC-15 — Carteiras

> Depende de: 14 · Desbloqueia: 17

## Objetivo

Cadastro e edição das carteiras principal e secundária, com validação, usadas como opções no pagamento. Inclui a simulação de conexão/recusa/desconexão usada no checkout. Atende §3 "Carteiras", §5 (Carteiras) e §9.8 (parte).

## Contratos

| Método e rota | Corpo | Resposta / erros |
| --- | --- | --- |
| `GET /me/wallets` | — | `{ primary: Wallet \| null, secondary: Wallet \| null }` |
| `PUT /me/wallets/primary` | `UpsertWalletInput` | `Wallet`; 422 `VALIDATION_ERROR` |
| `PUT /me/wallets/secondary` | `UpsertWalletInput \| { sameAsPrimary: true }` | `Wallet`; 422; 409 `VALIDATION_ERROR` se endereço igual ao da principal sem `sameAsPrimary` |
| `DELETE /me/wallets/secondary` | — | `204` |
| `POST /me/wallets/:id/connect` | `{ network }` | `{ status: 'connected', connectedAt }`; 409 `WALLET_REJECTED` (cenário `wallet-refused`) |
| `DELETE /me/wallets/:id/connection` | — | `204` |

`UpsertWalletInput = { label, provider: 'metamask' | 'coinbase' | 'walletconnect', address, network, ensName?: string | null }`.

Validação (schema compartilhado `UpsertWalletInputSchema`, já implementado na SPEC-04): `address` conforme a rede (`^0x[a-fA-F0-9]{40}$` em Ethereum/Polygon, base58 de 32–44 caracteres em Solana); `ensName` opcional, com subdomínios (`nova.kurio.eth`) e só em redes EVM; `network` compatível com o provedor (MetaMask/Coinbase: Ethereum e Polygon; WalletConnect: também Solana — regra simulada, documentar).

## Facade (`src/facades/wallets/`)

```ts
interface WalletsFacade extends Facade<WalletsResponse> {
  list: Wallet[];                                   // [primary, secondary] existentes
  savePrimary(input: UpsertWalletInput): Promise<Wallet>;
  saveSecondary(input: UpsertWalletInput | { sameAsPrimary: true }): Promise<Wallet>;
  removeSecondary(): Promise<void>;
  pending: { primary: boolean; secondary: boolean; remove: boolean };
}

interface WalletConnectionFacade {                  // usado no checkout (SPEC-17)
  status: 'disconnected' | 'connecting' | 'connected' | 'rejected';
  connect(walletId: string, network: Network): Promise<void>;
  disconnect(): Promise<void>;
  error: AppError | null;
}
```

A conexão é estado de sessão do checkout (não persiste após logout); a desconexão também pode vir do servidor simulado (painel/controle → `WALLET_DISCONNECTED` na criação do pedido).

## UI (`/carteiras`)

- "Carteira principal" + "Estas carteiras ficam disponíveis no pagamento e para receber NFTs comprados." + `WalletForm`: Apelido*, Tipo de carteira* (`Select`: MetaMask, Coinbase Wallet, WalletConnect com logos), Rede* (`Select`), Endereço da carteira* (placeholder "Endereço 0x da carteira", fonte mono, botão colar), ENS (opcional, `EnsInput`); "Salvar carteira".
- "Carteira secundária": `Checkbox` "Igual à carteira principal" (no Figma é rádio; desvio documentado). Sem secundária → `EmptyState` "Você ainda não adicionou uma carteira secundária." + "Adicionar" (expande o form). Com secundária → card com endereço truncado `0xA91F…E82C` (copiar), rede, menu ⋮ (Editar, Remover com `AlertDialog` de confirmação).
- Sem carteira principal: card de destaque explicando que é necessária para comprar, com link para o formulário.
- Mobile: formulários em 1 coluna; `WalletOption` com menu ⋮ como no frame de pagamento mobile.

## Componentes

`WalletForm`, `WalletOption` (`wallet`, `selected`, `onSelect`, `onMenu`; seleção por rádio com borda Primary e texto "Selecionada"), `WalletSelector` (radiogroup com setas), `AddressText` (truncado no meio, `title` e botão copiar com feedback acessível), `EmptyState`.

## Storybook

`WalletForm` (Empty, Filled, InvalidAddress, Submitting), `WalletOption` (Default, Selected, MobileWithMenu), `WalletSelector` (Desktop, MobileConnected, NoneSelected), `AddressText`, `EmptyState`. `Pages/Wallets`: Desktop, Mobile, NoWallets, WithSecondary.

## Testes unitários

- `contracts/wallets.test.ts`: endereço válido/inválido (39 e 41 hex, sem `0x`, caracteres não hex); ENS; compatibilidade rede × provedor.
- `lib/address.test.ts`: `truncateAddress('0xA91F…')` → `0xA91F…E82C`; não trunca strings curtas.
- `facades/wallets/use-wallets-facade.test.tsx` (MSW node): salvar principal atualiza cache; `sameAsPrimary` copia dados; remover secundária volta ao vazio; 422 vira erro de campo.
- `facades/wallets/use-wallet-connection.test.tsx`: `connecting → connected`; cenário `wallet-refused` → `rejected` com erro; `disconnect` volta a `disconnected`; logout reseta.
- `components/marketplace/checkout/wallet-selector.test.tsx`: navegação por setas, `aria-checked`, rótulo inclui provedor, apelido e rede.

## Testes E2E

`specs/08-conta.spec.ts` (parte carteiras, §9.8):

1. Bruno (sem carteiras) cadastra principal com endereço inválido → erro; corrige → salva; refresh mantém.
2. Marca "Igual à carteira principal" → secundária criada; remove com confirmação.
3. Carteiras salvas aparecem como opções no pagamento (ponte com SPEC-17).

## Critérios de aceite

- [ ] Principal e secundária com cadastro, edição e remoção (secundária), persistentes.
- [ ] Validação do cliente e da API por campo.
- [ ] Conexão simulada com sucesso, recusa e desconexão disponível para o checkout.

## Notas de implementação (29/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Resultado das ações | `savePrimary`/`saveSecondary`/`removeSecondary` devolvem `{ ok, error }` com `fieldErrors` por campo | Mesmo padrão de sessão e perfil |
| Conexão (checkout) | `useWalletConnection` guarda o estado no cache privado (`['private', userId, 'wallet-connection']`, com `initialData`) | Compartilhado entre os passos do checkout e limpo no logout; sem `initialData`, uma busca inicial atrasada sobrescrevia a conexão recém-feita (achado no teste) |
| Formulário | Rede filtrada pelo provedor (troca automática se a escolhida não for aceita); ENS desabilitado em Solana; ENS vazio vira `null` antes de validar; botão "Colar endereço" | A regra simulada fica visível no formulário |
| Validação no envio | `WalletForm` valida no envio e revalida a cada tecla (não ao sair do campo) | Validar ao sair do campo exibia o erro no momento do toque em "Salvar", empurrava o botão e o toque não enviava (achado no E2E mobile) |
| "Igual à carteira principal" | Checkbox marca na hora (volta se o servidor recusar); desmarcar abre o formulário da secundária | Resposta imediata ao clique |
| Remover secundária | Menu ⋮ (Editar, Remover) + `AlertDialog` de confirmação | Como na spec |
| Seleção por setas | `WalletSelector` usa o `RadioGroup` do Radix: a seta seleciona quando o foco chega; nos testes a tecla é segurada (`{ArrowDown>}`) | O foco do Radix vem num `setTimeout`; o `userEvent` soltava a tecla antes |
| Ponte com o pagamento | `WalletSelector`/`WalletOption` e `useWalletConnection` prontos; o E2E "carteiras como opções no pagamento" fica na SPEC-17 | A tela de pagamento ainda é provisória |
