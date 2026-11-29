import { describe, expect, it } from 'vitest';
import { catalogSearchSchema } from '@/app/search-params';
import type { CatalogQuery } from '@/contracts';
import { eth } from '@/lib/eth';
import { catalogPageSize, fromCatalogQuery, toCatalogQuery } from './catalog-url';

const url = (raw: Record<string, unknown>) => catalogSearchSchema.parse(raw);

describe('toCatalogQuery', () => {
  it('URL padrão → só página e tamanho (padrões omitidos)', () => {
    expect(toCatalogQuery(url({}), 9)).toEqual({ page: 1, pageSize: 9 });
  });

  it('traduz todos os parâmetros pt-BR para a API', () => {
    const query = toCatalogQuery(
      url({
        busca: ' Ape ',
        colecoes: 'musica,arte-digital',
        redes: 'polygon',
        min: '0,5',
        max: '3',
        aba: 'em-alta',
        ordem: 'menor-preco',
        pagina: '2',
      }),
      9,
    );
    expect(query).toEqual({
      q: 'Ape',
      collections: ['arte-digital', 'musica'],
      networks: ['polygon'],
      minPrice: '0.5',
      maxPrice: '3',
      tab: 'trending',
      sort: 'price_asc',
      page: 2,
      pageSize: 9,
    });
  });

  it('listas ordenadas e sem duplicatas: a mesma seleção gera a mesma key', () => {
    const a = toCatalogQuery(url({ colecoes: ['musica', 'arte-digital'] }), 9);
    const b = toCatalogQuery(url({ colecoes: ['arte-digital', 'musica', 'musica'] }), 9);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('valores inválidos caem no padrão', () => {
    expect(
      toCatalogQuery(
        url({ aba: 'x', ordem: 'y', pagina: '-3', min: 'abc', redes: 'bitcoin', colecoes: 'A B' }),
        10,
      ),
    ).toEqual({ page: 1, pageSize: 10 });
  });

  it('min maior que max (link editado) inverte a faixa', () => {
    expect(toCatalogQuery(url({ min: '5', max: '1' }), 9)).toMatchObject({
      minPrice: '1',
      maxPrice: '5',
    });
  });
});

describe('fromCatalogQuery', () => {
  it('é o inverso de toCatalogQuery (idempotente)', () => {
    const query: CatalogQuery = {
      q: 'ape',
      collections: ['arte-digital', 'musica'],
      networks: ['ethereum', 'polygon'],
      minPrice: eth('0.02'),
      maxPrice: eth('12.3'),
      tab: 'new',
      sort: 'popular',
      page: 3,
      pageSize: 9,
    };
    const state = fromCatalogQuery(query);
    expect(state).toEqual({
      busca: 'ape',
      colecoes: ['arte-digital', 'musica'],
      redes: ['ethereum', 'polygon'],
      min: '0.02',
      max: '12.3',
      aba: 'novos',
      ordem: 'populares',
      pagina: 3,
    });
    expect(toCatalogQuery(state, 9)).toEqual(query);
    expect(fromCatalogQuery(toCatalogQuery(state, 9))).toEqual(state);
  });

  it('consulta mínima → padrões da URL', () => {
    expect(fromCatalogQuery({})).toEqual(url({}));
  });
});

describe('catalogPageSize', () => {
  it('9 no desktop/tablet, 10 no mobile', () => {
    expect(catalogPageSize(true)).toBe(9);
    expect(catalogPageSize(false)).toBe(10);
  });
});
