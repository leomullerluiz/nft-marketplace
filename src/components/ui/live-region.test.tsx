import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { announce } from '@/lib/announce';
import { LiveRegion } from './live-region';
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

  it('troca o nó a cada anúncio para repetir mensagens iguais', () => {
    render(<LiveRegion />);
    act(() => announce('Carrinho atualizado'));
    const first = screen.getByRole('status').firstElementChild;
    act(() => announce('Carrinho atualizado'));
    const second = screen.getByRole('status').firstElementChild;
    expect(second).toHaveTextContent('Carrinho atualizado');
    expect(second).not.toBe(first);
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
