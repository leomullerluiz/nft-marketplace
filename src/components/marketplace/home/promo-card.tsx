import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import type { PromoContent } from '@/content/home';
import { cn } from '@/lib/utils';

interface PromoCardProps {
  promo: PromoContent;
  className?: string;
}

/** Arte + título + texto + "Explorar →" (catálogo já filtrado). */
export function PromoCard({ promo, className }: PromoCardProps) {
  return (
    <article
      className={cn(
        'grid overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-[2fr_3fr]',
        className,
      )}
    >
      <img
        src={promo.image.src}
        alt={promo.image.alt}
        width={promo.image.width}
        height={promo.image.height}
        loading="lazy"
        className="h-full min-h-40 w-full object-cover"
      />
      <div className="grid content-center gap-3 p-6">
        <h3 className="text-title font-bold">{promo.title}</h3>
        <p className="text-body text-muted-foreground">{promo.description}</p>
        <Link
          to="/"
          search={promo.search}
          hash="catalogo"
          className="inline-flex items-center gap-2 font-bold text-accent-foreground hover:underline max-md:min-h-11"
        >
          Explorar<span className="sr-only">: {promo.title}</span>
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </article>
  );
}
