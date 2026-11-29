import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { announce } from '@/lib/announce';
import { ANNOUNCE_INTERVAL_MS, LiveRegion } from './live-region';
import { Spinner } from './spinner';
import { VisuallyHidden } from './visually-hidden';

describe('LiveRegion', () => {
  it('existe desde o primeiro render, vazio', () => {
    render(<LiveRegion />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });

  it('anuncia mensagens educadas na região polite', () => {
    render(<LiveRegion />);
    act(() => announce('Emerald Ape #042 adicionado aos favoritos'));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Emerald Ape #042 adicionado aos favoritos',
    );
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });

  it('anuncia erros bloqueantes na região assertive', () => {
    render(<LiveRegion />);
    act(() => announce('Não foi possível confirmar o pedido', 'assertive'));
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível confirmar o pedido');
  });

  it('fila: mensagens saem em ordem, uma por vez', () => {
    vi.useFakeTimers();
    render(<LiveRegion />);
    act(() => {
      announce('Primeira');
      announce('Segunda');
      announce('Terceira');
    });
    expect(screen.getByRole('status')).toHaveTextContent('Primeira');
    act(() => vi.advanceTimersByTime(ANNOUNCE_INTERVAL_MS));
    expect(screen.getByRole('status')).toHaveTextContent('Segunda');
    act(() => vi.advanceTimersByTime(ANNOUNCE_INTERVAL_MS));
    expect(screen.getByRole('status')).toHaveTextContent('Terceira');
    vi.useRealTimers();
  });

  it('mesma mensagem seguida é agrupada; depois da vez dela, repete com nó novo', () => {
    vi.useFakeTimers();
    render(<LiveRegion />);
    act(() => {
      announce('Carrinho atualizado');
      announce('Carrinho atualizado');
      announce('Outra');
    });
    const first = screen.getByRole('status').firstElementChild;
    act(() => vi.advanceTimersByTime(ANNOUNCE_INTERVAL_MS));
    // A repetição foi agrupada: a próxima da fila já é "Outra".
    expect(screen.getByRole('status')).toHaveTextContent('Outra');
    act(() => vi.advanceTimersByTime(ANNOUNCE_INTERVAL_MS));
    act(() => announce('Outra'));
    act(() => announce('Carrinho atualizado'));
    act(() => vi.advanceTimersByTime(ANNOUNCE_INTERVAL_MS));
    const again = screen.getByRole('status').firstElementChild;
    expect(again).toHaveTextContent('Carrinho atualizado');
    expect(again).not.toBe(first);
    vi.useRealTimers();
  });

  it('valores com ponto decimal são lidos com vírgula', () => {
    render(<LiveRegion />);
    act(() => announce('O preço de Emerald Ape #042 mudou de 1.19 para 1.31 ETH.'));
    expect(screen.getByRole('status')).toHaveTextContent(
      'O preço de Emerald Ape #042 mudou de 1,19 para 1,31 ETH.',
    );
  });

  it('erro bloqueante vai para a região assertive; o padrão é polite', () => {
    render(<LiveRegion />);
    act(() => announce('Pedido criado'));
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });

  it('para de ouvir ao desmontar', () => {
    const { unmount } = render(<LiveRegion />);
    unmount();
    expect(() => act(() => announce('depois do unmount'))).not.toThrow();
  });
});

describe('Spinner', () => {
  it('sem label é decorativo', () => {
    const { container } = render(<Spinner />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('com label é um status anunciado', () => {
    render(<Spinner label="Verificando seu pedido…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Verificando seu pedido…');
  });
});

describe('VisuallyHidden', () => {
  it('fica disponível só para leitores de tela', () => {
    render(<VisuallyHidden>preço anterior</VisuallyHidden>);
    expect(screen.getByText('preço anterior')).toHaveClass('sr-only');
  });
});
