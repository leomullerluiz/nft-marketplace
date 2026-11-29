import { ArrowRight, Pause, Play } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { ImageRef } from '@/contracts';
import { HERO_COPY } from '@/content/home';
import { REDUCED_MOTION_QUERY, useMediaQuery } from '@/lib/use-media-query';
import { cn } from '@/lib/utils';

export interface HeroSlide {
  id: string;
  name: string;
  image: ImageRef;
}

export interface HeroBannerProps {
  /** Artes do carrossel (`undefined` enquanto carrega). */
  slides: HeroSlide[] | undefined;
  /** EXPLORAR: leva ao catálogo. */
  onExplore: () => void;
  /** Intervalo do autoplay (ms). */
  interval?: number;
  copy?: typeof HERO_COPY;
}

/**
 * Hero da Início. O carrossel troca a arte: autoplay pausável (botão, hover e
 * foco) e desligado com movimento reduzido; indicadores são botões
 * ("Slide 2 de 3"). No mobile vira um card com gradiente e duas artes.
 */
export function HeroBanner({
  slides,
  onExplore,
  interval = 6000,
  copy = HERO_COPY,
}: HeroBannerProps) {
  const titleId = useId();
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovering, setHovering] = useState(false);
  const count = slides?.length ?? 0;
  const autoplay = count > 1 && !reducedMotion;
  const active = slides?.[index % Math.max(count, 1)];
  const next = slides?.[(index + 1) % Math.max(count, 1)];

  useEffect(() => {
    if (!autoplay || paused || hovering) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % count), interval);
    return () => clearInterval(timer);
  }, [autoplay, paused, hovering, count, interval]);

  return (
    <section
      aria-labelledby={titleId}
      className="grid items-center gap-8 overflow-hidden max-md:rounded-2xl max-md:bg-gradient-to-br max-md:from-secondary max-md:via-card max-md:to-background max-md:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:grid-cols-[minmax(0,37.5rem)_minmax(0,1fr)] xl:gap-16"
    >
      <div className="grid gap-4 md:gap-6">
        <p className="text-caption font-bold uppercase tracking-[0.2em] text-accent-foreground">
          {copy.greeting}
        </p>
        <h1 id={titleId} className="text-display-sm uppercase xl:text-display">
          {/* O mobile do Figma usa outro título; o nome acessível é sempre o principal. */}
          <span aria-hidden="true" className="md:hidden">
            {copy.mobileTitle}
          </span>
          <span className="max-md:sr-only">{copy.title}</span>
        </h1>
        <p className="hidden max-w-prose text-body-lg font-normal text-muted-foreground md:block">
          {copy.text}
        </p>
        <div>
          <Button size="lg" onClick={onExplore} className="uppercase max-md:hidden">
            {copy.cta}
          </Button>
          <Button
            variant="link"
            onClick={onExplore}
            className="gap-2 font-bold uppercase md:hidden"
          >
            {copy.cta} <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div
        role="region"
        aria-roledescription="carrossel"
        aria-label="Artes em destaque"
        className="grid gap-4"
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onFocus={() => setHovering(true)}
        onBlur={() => setHovering(false)}
      >
        {!slides || !active ? (
          <Skeleton className="aspect-square w-full rounded-lg" />
        ) : (
          <div className="relative">
            {slides.map((slide, position) => (
              <div
                key={slide.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${position + 1} de ${count}: ${slide.name}`}
                hidden={slide.id !== active.id}
              >
                <img
                  src={slide.image.src}
                  alt={slide.image.alt}
                  width={slide.image.width}
                  height={slide.image.height}
                  // React 18 só repassa o atributo em minúsculas.
                  {...(position === 0 ? { fetchpriority: 'high' } : {})}
                  className="aspect-square w-full rounded-lg object-cover shadow-xl shadow-black/40"
                />
              </div>
            ))}
            {/* Segunda arte sobreposta (mobile, Figma). */}
            {next && next.id !== active.id && (
              <img
                src={next.image.src}
                alt=""
                width={next.image.width}
                height={next.image.height}
                className="absolute -bottom-4 -right-2 w-2/5 rotate-6 rounded-lg border-4 border-card object-cover md:hidden"
              />
            )}
          </div>
        )}
        {count > 1 && (
          <div className="flex items-center justify-center gap-2 max-md:gap-0">
            {slides?.map((slide, position) => {
              const current = position === index % count;
              return (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Slide ${position + 1} de ${count}`}
                  aria-current={current ? 'true' : undefined}
                  onClick={() => setIndex(position)}
                  className="flex size-6 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:size-11"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'block h-2 rounded-full transition-all motion-reduce:transition-none',
                      current ? 'w-6 bg-primary' : 'w-2 bg-muted-foreground/60',
                    )}
                  />
                </button>
              );
            })}
            {autoplay && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label="Pausar troca automática"
                aria-pressed={paused}
                onClick={() => setPaused((value) => !value)}
              >
                {paused ? <Play /> : <Pause />}
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
