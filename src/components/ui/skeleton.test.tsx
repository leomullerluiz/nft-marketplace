import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Skeleton, SkeletonGroup } from './skeleton';

describe('Skeleton', () => {
  it('aplica as dimensões recebidas e a classe de shimmer', () => {
    render(<Skeleton data-testid="card" className="h-[356px] w-[258px]" />);
    const skeleton = screen.getByTestId('card');
    expect(skeleton).toHaveClass('skeleton', 'h-[356px]', 'w-[258px]');
  });

  it('é decorativo para leitores de tela', () => {
    render(<Skeleton data-testid="linha" />);
    expect(screen.getByTestId('linha')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('SkeletonGroup', () => {
  it('marca o container como ocupado e anuncia "Carregando…"', () => {
    render(
      <SkeletonGroup data-testid="grade">
        <Skeleton className="h-10" />
      </SkeletonGroup>,
    );
    expect(screen.getByTestId('grade')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Carregando…')).toHaveClass('sr-only');
  });

  it('aceita um rótulo específico', () => {
    render(<SkeletonGroup label="Carregando catálogo" />);
    expect(screen.getByText('Carregando catálogo')).toBeInTheDocument();
  });
});
