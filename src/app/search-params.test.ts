import { describe, expect, it } from 'vitest';
import {
  CATALOG_SEARCH_DEFAULTS,
  catalogSearchSchema,
  loginSearchSchema,
  nftSearchSchema,
  parseSearchValue,
  rootSearchSchema,
  signUpSearchSchema,
  stringifySearchValue,
} from './search-params';

describe('catalogSearchSchema', () => {
  it('aplica os padrões sem parâmetros', () => {
    expect(catalogSearchSchema.parse({})).toEqual({ ...CATALOG_SEARCH_DEFAULTS });
  });

  it('aceita valores válidos, com listas em CSV ou array', () => {
    expect(
      catalogSearchSchema.parse({
        busca: '  ape ',
        colecoes: 'arte-digital, musica',
        redes: ['ethereum'],
        min: '0,02',
        max: '1.5',
        aba: 'em-alta',
        ordem: 'menor-preco',
        pagina: '3',
      }),
    ).toEqual({
      busca: 'ape',
      colecoes: ['arte-digital', 'musica'],
      redes: ['ethereum'],
      min: '0.02',
      max: '1.5',
      aba: 'em-alta',
      ordem: 'menor-preco',
      pagina: 3,
    });
  });

  it('descarta valores inválidos sem quebrar', () => {
    expect(
      catalogSearchSchema.parse({
        busca: 'x'.repeat(61),
        colecoes: 'Arte Digital',
        redes: 'bitcoin',
        min: 'abc',
        max: { valor: 1 },
        aba: 'favoritos',
        ordem: 'aleatorio',
        pagina: 'abc',
      }),
    ).toEqual({ ...CATALOG_SEARCH_DEFAULTS, busca: undefined, min: undefined, max: undefined });
    expect(catalogSearchSchema.parse({ pagina: 0 }).pagina).toBe(1);
    expect(catalogSearchSchema.parse({ pagina: 2.5 }).pagina).toBe(1);
  });
});

describe('schemas das demais rotas', () => {
  it('root: diálogo de auth e redirect interno', () => {
    expect(rootSearchSchema.parse({ auth: 'entrar', redirect: '/carrinho' })).toEqual({
      auth: 'entrar',
      redirect: '/carrinho',
    });
    expect(rootSearchSchema.parse({ auth: 'admin', redirect: 'https://evil.example' })).toEqual({
      auth: undefined,
      redirect: undefined,
    });
  });

  it('login: motivo conhecido e redirect seguro', () => {
    expect(loginSearchSchema.parse({ motivo: 'sessao-expirada', redirect: '/perfil' })).toEqual({
      motivo: 'sessao-expirada',
      redirect: '/perfil',
    });
    expect(loginSearchSchema.parse({ motivo: 'outro', redirect: '//evil' })).toEqual({
      motivo: undefined,
      redirect: undefined,
    });
  });

  it('cadastro e detalhe', () => {
    expect(signUpSearchSchema.parse({ redirect: '/checkout/pagamento' }).redirect).toBe(
      '/checkout/pagamento',
    );
    expect(nftSearchSchema.parse({ edicao: '1-50' })).toEqual({ edicao: '1-50' });
    expect(nftSearchSchema.parse({ edicao: '' })).toEqual({ edicao: undefined });
  });
});

describe('serialização da URL', () => {
  it('listas viram CSV e escalares mantêm o JSON do router', () => {
    expect(stringifySearchValue(['arte-digital', 'musica'])).toBe('arte-digital,musica');
    expect(stringifySearchValue(2)).toBe('2');
    expect(stringifySearchValue(true)).toBe('true');
  });

  it('a leitura entrega o texto cru para o schema decidir', () => {
    expect(parseSearchValue('arte-digital,musica')).toBe('arte-digital,musica');
    expect(parseSearchValue('2')).toBe('2');
  });
});
