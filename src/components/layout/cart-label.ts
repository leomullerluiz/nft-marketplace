/** Nome acessível do link do carrinho: "Carrinho, 3 itens". */
export function cartLabel(count: number): string {
  return count === 0 ? 'Carrinho, vazio' : `Carrinho, ${count} ${count === 1 ? 'item' : 'itens'}`;
}
