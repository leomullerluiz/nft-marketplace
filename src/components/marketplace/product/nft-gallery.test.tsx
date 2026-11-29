import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import type { ImageRef } from '@/contracts';
import { NftGallery } from './nft-gallery';

const IMAGES: ImageRef[] = [1, 2, 3, 4].map((n) => ({
  src: `data:image/svg+xml,${n}`,
  alt: `Arte do NFT Emerald Ape #042, variação ${n} de 4`,
  width: 640,
  height: 640,
}));

describe('NftGallery', () => {
  it('miniatura ativa com aria-pressed e arte principal com alt', async () => {
    const user = userEvent.setup();
    render(<NftGallery images={IMAGES} name="Emerald Ape #042" />);
    expect(screen.getByRole('button', { name: 'Imagem 1 de 4' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('img', { name: IMAGES[0]!.alt })).toHaveAttribute('width', '640');
    await user.click(screen.getByRole('button', { name: 'Imagem 3 de 4' }));
    expect(screen.getByRole('button', { name: 'Imagem 3 de 4' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Imagem 1 de 4' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('img', { name: IMAGES[2]!.alt })).toBeInTheDocument();
  });

  it('lupa abre o zoom em diálogo', async () => {
    const user = userEvent.setup();
    render(<NftGallery images={IMAGES} name="Emerald Ape #042" />);
    await user.click(screen.getByRole('button', { name: 'Ampliar imagem' }));
    const dialog = await screen.findByRole('dialog', { name: 'Emerald Ape #042' });
    expect(within(dialog).getByRole('img', { name: IMAGES[0]!.alt })).toBeInTheDocument();
  });

  it('sem violações de acessibilidade', async () => {
    const { container } = render(<NftGallery images={IMAGES} name="Emerald Ape #042" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
