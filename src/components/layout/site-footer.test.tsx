import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/render';
import { SiteFooter, type SiteFooterProps } from './site-footer';

function renderFooter(props: Partial<SiteFooterProps> = {}) {
  const onSubscribe = vi.fn();
  return renderWithProviders(
    <SiteFooter
      newsletterStatus="idle"
      newsletterError={null}
      onSubscribe={onSubscribe}
      {...props}
    />,
  ).then((utils) => ({ ...utils, onSubscribe }));
}

describe('SiteFooter', () => {
  it('valida o e-mail antes de enviar', async () => {
    const { user, onSubscribe } = await renderFooter();
    const input = screen.getByLabelText('Receba os lançamentos');
    await user.type(input, 'nao-e-email');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(onSubscribe).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('status')).not.toBeEmptyDOMElement();

    await user.clear(input);
    await user.type(input, 'ana@kurio.dev');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(onSubscribe).toHaveBeenCalledWith('ana@kurio.dev');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('mostra sucesso e erro do servidor na região de status', async () => {
    const { rerender } = await renderFooter({ newsletterStatus: 'success' });
    expect(screen.getByRole('status')).toHaveTextContent('Inscrição confirmada');
    rerender(
      <SiteFooter
        newsletterStatus="error"
        newsletterError="E-mail já inscrito"
        onSubscribe={vi.fn()}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('E-mail já inscrito');
  });

  it('links internos navegam e os fora do escopo ficam indisponíveis', async () => {
    await renderFooter();
    const profile = screen.getByRole('navigation', { name: 'Meu perfil' });
    expect(within(profile).getByRole('link', { name: 'Carteiras' })).toHaveAttribute(
      'href',
      '/carteiras',
    );
    const help = screen.getByRole('navigation', { name: 'Central de ajuda' });
    expect(within(help).getByRole('link', { name: /Como comprar/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('redes sociais abrem em nova aba com rel seguro', async () => {
    await renderFooter();
    const social = screen.getByRole('list', { name: 'Redes sociais' });
    for (const link of within(social).getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(link).toHaveAccessibleName(/abre em nova aba/);
    }
  });

  it('não tem violações de acessibilidade', async () => {
    const { container } = await renderFooter();
    expect(await axe(container)).toHaveNoViolations();
  });
});
