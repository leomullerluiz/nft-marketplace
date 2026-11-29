import { describe, expect, it, vi } from 'vitest';
import * as announceModule from '@/lib/announce';
import { createChangeFeed, GROUP_WINDOW_MS } from './change-feed';

function setup() {
  let time = 1000;
  const announce = vi.spyOn(announceModule, 'announce').mockImplementation(() => {});
  const feed = createChangeFeed(() => time);
  return { feed, announce, advance: (ms: number) => (time += ms) };
}

describe('createChangeFeed', () => {
  it('novo aviso entra no topo e é anunciado', () => {
    const { feed, announce } = setup();
    const listener = vi.fn();
    feed.subscribe(listener);
    feed.push('nft:a', ['O preço mudou.', 'A edição esgotou.']);
    expect(feed.getAll()).toHaveLength(1);
    expect(announce).toHaveBeenCalledWith('O preço mudou. A edição esgotou.');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('mesmo recurso dentro da janela agrupa sem novo anúncio; fora dela cria outro', () => {
    const { feed, announce, advance } = setup();
    feed.push('nft:a', ['1']);
    advance(GROUP_WINDOW_MS - 1);
    feed.push('nft:a', ['2']);
    expect(feed.getAll()).toHaveLength(1);
    expect(feed.getAll()[0]?.messages).toEqual(['2']);
    expect(announce).toHaveBeenCalledTimes(1);
    advance(GROUP_WINDOW_MS);
    feed.push('nft:a', ['3']);
    expect(feed.getAll()).toHaveLength(2);
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('mostra no máximo 3; dispensar e limpar', () => {
    const { feed } = setup();
    ['a', 'b', 'c', 'd'].forEach((key) => feed.push(`nft:${key}`, [key]));
    expect(feed.getAll().map((change) => change.key)).toEqual(['nft:d', 'nft:c', 'nft:b']);
    feed.dismiss(feed.getAll()[0]!.id);
    expect(feed.getAll()).toHaveLength(2);
    feed.clear();
    expect(feed.getAll()).toEqual([]);
  });

  it('lista vazia de mensagens é ignorada', () => {
    const { feed } = setup();
    feed.push('nft:a', []);
    expect(feed.getAll()).toEqual([]);
  });
});
