import { describe, expect, it } from 'vitest';
import { catalogSearchSchema } from '@/app/search-params';
import { eth } from '@/lib/eth';
import {
  CLEAR_FILTERS_PATCH,
  countActiveFilters,
  toggleValue,
  updateSearch,
} from './update-search';

const onPage3 = catalogSearchSchema.parse({
  busca: 'ape',
  colecoes: 'musica',
  aba: 'novos',
  ordem: 'menor-preco',
  pagina: '3',
});

describe('updateSearch', () => {
  it.each([
    ['busca', { busca: 'nomad' }],
    ['coleções', { colecoes: ['musica', 'jogos'] }],
    ['redes', { redes: ['polygon' as const] }],
    ['preço', { min: eth('1') }],
    ['aba', { aba: 'em-alta' as const }],
    ['ordem', { ordem: 'maior-preco' as const }],
  ])('mudar %s volta para a página 1', (_label, patch) => {
    expect(updateSearch(onPage3, patch).pagina).toBe(1);
  });

  it('mudar a página mantém filtros, aba e ordem', () => {
    expect(updateSearch(onPage3, { pagina: 4 })).toEqual({ ...onPage3, pagina: 4 });
  });

  it('limpar filtros mantém aba e ordem', () => {
    const next = updateSearch(onPage3, CLEAR_FILTERS_PATCH);
    expect(next).toMatchObject({
      busca: undefined,
      colecoes: [],
      aba: 'novos',
      ordem: 'menor-preco',
      pagina: 1,
    });
  });
});

describe('toggleValue', () => {
  it('adiciona e remove', () => {
    expect(toggleValue(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleValue(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe('countActiveFilters', () => {
  it('coleções + redes + faixa de preço (busca não conta)', () => {
    const state = catalogSearchSchema.parse({
      busca: 'ape',
      colecoes: 'musica,jogos',
      redes: 'polygon',
      min: '1',
      max: '2',
    });
    expect(countActiveFilters(state)).toBe(4);
    expect(countActiveFilters(catalogSearchSchema.parse({}))).toBe(0);
  });
});
