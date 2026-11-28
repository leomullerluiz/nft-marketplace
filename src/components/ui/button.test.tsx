import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { composeStories } from '@storybook/react-vite';
import { Button } from './button';
import * as stories from './button.stories';

const { Loading, LargePill, Default } = composeStories(stories);

describe('Button (stories reaproveitadas via composeStories)', () => {
  it('Loading: desabilita o clique e expõe aria-busy', async () => {
    render(<Loading />);
    const button = screen.getByRole('button', { name: 'Confirmar compra' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    expect(Loading.args.onClick).not.toHaveBeenCalled();
  });

  it('LargePill: shape="pill" aplica rounded-full e altura lg', () => {
    render(<LargePill />);
    expect(screen.getByRole('button', { name: 'Comprar NFT' })).toHaveClass('rounded-full', 'h-12');
  });

  it('Default: executa a play function da story no jsdom', async () => {
    // render() do Testing Library (desmontado no cleanup) + play da story no mesmo container.
    // `Story.run()` montaria num root próprio que vazaria para os testes seguintes.
    const { container } = render(<Default />);
    await Default.play?.({ ...Default, canvasElement: container } as never);
    expect(Default.args.onClick).toHaveBeenCalledOnce();
  });
});

describe('Button', () => {
  it('dispara onClick no estado normal', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Comprar</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Comprar' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  describe('loading', () => {
    it('desabilita, expõe aria-busy e mantém o nome acessível', () => {
      render(<Button loading>Confirmar compra</Button>);
      const button = screen.getByRole('button', { name: 'Confirmar compra' });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('aria-busy', 'true');
    });

    it('não dispara onClick (evita envio duplicado)', async () => {
      const onClick = vi.fn();
      render(
        <Button loading onClick={onClick}>
          Confirmar compra
        </Button>,
      );
      await userEvent.click(screen.getByRole('button'));
      expect(onClick).not.toHaveBeenCalled();
    });

    it('esconde o texto só visualmente para manter a largura', () => {
      render(<Button loading>Salvar</Button>);
      expect(screen.getByText('Salvar')).toHaveClass('opacity-0');
      expect(screen.getByText('Salvar')).toBeInTheDocument();
    });

    it('sem loading não define aria-busy', () => {
      render(<Button>Salvar</Button>);
      expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy');
      expect(screen.getByText('Salvar')).not.toHaveClass('opacity-0');
    });
  });

  it('asChild preserva o elemento filho e aplica as classes', () => {
    render(
      <Button asChild variant="outline">
        <a href="/carrinho">Ver carrinho</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Ver carrinho' });
    expect(link).toHaveAttribute('href', '/carrinho');
    expect(link).toHaveClass('border-input-strong');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it.each([
    ['default', 'bg-primary'],
    ['outline', 'border-input-strong'],
    ['destructive', 'bg-destructive-strong'],
    ['link', 'text-accent-foreground'],
  ] as const)('variant %s aplica %s', (variant, expected) => {
    render(<Button variant={variant}>Ação</Button>);
    expect(screen.getByRole('button')).toHaveClass(expected);
  });

  it.each([
    ['sm', 'h-8'],
    ['default', 'h-10'],
    ['lg', 'h-12'],
  ] as const)('size %s tem altura do Figma (%s)', (size, expected) => {
    render(<Button size={size}>Ação</Button>);
    expect(screen.getByRole('button')).toHaveClass(expected);
  });

  it('shape pill arredonda totalmente; default usa o raio de 6px', () => {
    const { rerender } = render(<Button shape="pill">Ação</Button>);
    expect(screen.getByRole('button')).toHaveClass('rounded-full');
    rerender(<Button>Ação</Button>);
    expect(screen.getByRole('button')).toHaveClass('rounded-md');
  });

  it('link não tem altura fixa nem padding', () => {
    render(<Button variant="link">Esqueceu a senha?</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveClass('h-auto', 'px-0');
    expect(button).not.toHaveClass('h-10');
  });

  it('botão só com ícone fica acessível com aria-label', async () => {
    const { container } = render(
      <Button size="icon" aria-label="Remover Emerald Ape #042">
        <svg aria-hidden="true" />
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Remover Emerald Ape #042' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
