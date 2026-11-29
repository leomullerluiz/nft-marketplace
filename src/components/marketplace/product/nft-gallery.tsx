import { ZoomIn } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { ImageRef } from '@/contracts';
import { cn } from '@/lib/utils';

interface NftGalleryProps {
  images: readonly ImageRef[];
  name: string;
  /** Mobile: arte em tela cheia, sem miniaturas laterais. */
  variant?: 'default' | 'mobile';
  className?: string;
}

/**
 * Miniaturas verticais (botões "Imagem 2 de 4" com `aria-pressed`) + arte
 * principal + lupa que abre o zoom em diálogo.
 */
export function NftGallery({ images, name, variant = 'default', className }: NftGalleryProps) {
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const zoomButton = useRef<HTMLButtonElement>(null);
  const current = images[index] ?? images[0];
  if (!current) return null;
  const mobile = variant === 'mobile';

  return (
    <div
      className={cn(
        'grid items-start gap-4',
        // Mobile: o painel sobe 24px sobre a galeria; as miniaturas ficam acima dele.
        mobile ? 'pb-8' : 'md:grid-cols-[5rem_minmax(0,1fr)]',
        className,
      )}
    >
      {images.length > 1 && (
        <ul
          aria-label="Imagens do NFT"
          className={cn(
            'flex gap-3',
            mobile ? 'order-2 justify-center' : 'order-2 md:order-none md:flex-col',
          )}
        >
          {images.map((image, position) => (
            <li key={image.src}>
              <button
                type="button"
                aria-label={`Imagem ${position + 1} de ${images.length}`}
                aria-pressed={position === index}
                onClick={() => setIndex(position)}
                className={cn(
                  'block overflow-hidden rounded-md border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  mobile ? 'size-12' : 'size-16 md:size-20',
                  position === index ? 'border-primary' : 'border-transparent opacity-70',
                )}
              >
                <img
                  src={image.src}
                  alt=""
                  width={image.width}
                  height={image.height}
                  className="size-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <img
          src={current.src}
          srcSet={current.srcSet}
          alt={current.alt}
          width={current.width}
          height={current.height}
          {...{ fetchpriority: 'high' }}
          className={cn(
            'aspect-square w-full object-cover',
            mobile ? 'rounded-none' : 'rounded-lg',
          )}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Ampliar imagem"
          ref={zoomButton}
          onClick={() => setZoomed(true)}
          className="absolute bottom-3 right-3 rounded-full border border-border bg-card/90 backdrop-blur"
        >
          <ZoomIn />
        </Button>
      </div>
      <Dialog open={zoomed} onOpenChange={setZoomed}>
        <DialogContent
          className="max-w-4xl"
          // Sem `DialogTrigger`, o Radix não devolve o foco: volta ao "Ampliar imagem".
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            zoomButton.current?.focus();
          }}
        >
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>
            Imagem {index + 1} de {images.length}
          </DialogDescription>
          <img
            src={current.src}
            alt={current.alt}
            width={current.width}
            height={current.height}
            className="max-h-[75dvh] w-full rounded-md object-contain"
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
