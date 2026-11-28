import { Link } from '@tanstack/react-router';
import { Bell, ShieldCheck, Star } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  FOOTER_BRAND,
  FOOTER_COLUMNS,
  FOOTER_HIGHLIGHTS,
  FOOTER_SOCIAL,
  FOOTER_WALLETS,
} from '@/content/footer';
import { NewsletterInputSchema } from '@/contracts';
import { cn } from '@/lib/utils';
import { Wordmark } from './basics';
import { UnavailableItem } from './unavailable-item';

const HIGHLIGHT_ICONS = { shield: ShieldCheck, star: Star, bell: Bell } as const;

export interface SiteFooterProps {
  newsletterStatus: 'idle' | 'pending' | 'success' | 'error';
  newsletterError: string | null;
  onSubscribe: (email: string) => void | Promise<void>;
  className?: string;
}

function NewsletterForm({
  newsletterStatus,
  newsletterError,
  onSubscribe,
}: Omit<SiteFooterProps, 'className'>) {
  const [email, setEmail] = useState('');
  const [clientError, setClientError] = useState<string | null>(null);
  const inputId = useId();
  const messageId = useId();
  const error = clientError ?? (newsletterStatus === 'error' ? newsletterError : null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = NewsletterInputSchema.safeParse({ email });
    if (!result.success) {
      setClientError(result.error.issues[0]?.message ?? 'Informe um e-mail válido');
      return;
    }
    setClientError(null);
    void onSubscribe(result.data.email);
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-2" aria-label="Newsletter">
      <label htmlFor={inputId} className="text-body font-bold">
        Receba os lançamentos
      </label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          type="email"
          autoComplete="email"
          placeholder="digite seu e-mail…"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
        />
        <Button type="submit" loading={newsletterStatus === 'pending'}>
          Enviar
        </Button>
      </div>
      <p
        id={messageId}
        role="status"
        className={cn('min-h-5 text-caption', error ? 'text-destructive-text' : 'text-success')}
      >
        {error ??
          (newsletterStatus === 'success' ? 'Inscrição confirmada. Até o próximo drop!' : '')}
      </p>
    </form>
  );
}

export function SiteFooter({ className, ...newsletter }: SiteFooterProps) {
  return (
    <footer className={cn('mt-16 border-t border-border', className)}>
      <div className="container grid gap-10 py-12 lg:grid-cols-[1fr_1fr_1fr_1.4fr]">
        {FOOTER_HIGHLIGHTS.map(({ icon, title, text }) => {
          const Icon = HIGHLIGHT_ICONS[icon];
          return (
            <div key={title} className="flex gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card text-accent-foreground">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 className="text-body font-bold">{title}</h2>
                <p className="text-caption text-muted-foreground">{text}</p>
              </div>
            </div>
          );
        })}
        <NewsletterForm {...newsletter} />
      </div>

      <div className="bg-secondary">
        <div className="container flex flex-col gap-3 py-8 md:flex-row md:items-center md:justify-between">
          <div>
            <Wordmark />
            <p className="text-caption text-muted-foreground">{FOOTER_BRAND.slogan}</p>
          </div>
          <address className="flex flex-col gap-1 text-caption not-italic text-muted-foreground md:items-end">
            <a href={`mailto:${FOOTER_BRAND.email}`} className="hover:text-foreground">
              {FOOTER_BRAND.email}
            </a>
            <span>{FOOTER_BRAND.phone}</span>
          </address>
        </div>
      </div>

      <div className="container grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        {FOOTER_COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="mb-3 text-body font-bold">{column.title}</h2>
            <ul className="grid gap-2 text-caption">
              {column.links.map((link) => (
                <li key={link.label}>
                  {link.href ? (
                    <Link to={link.href} className="text-muted-foreground hover:text-foreground">
                      {link.label}
                    </Link>
                  ) : (
                    <UnavailableItem>{link.label}</UnavailableItem>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="container flex flex-col gap-4 border-t border-border py-6 md:flex-row md:items-center md:justify-between">
        <ul className="flex gap-4 text-caption" aria-label="Redes sociais">
          {FOOTER_SOCIAL.map((social) => (
            <li key={social.label}>
              <a
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground"
              >
                {social.label}
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
            </li>
          ))}
        </ul>
        <ul className="flex flex-wrap gap-2" aria-label="Carteiras compatíveis">
          {FOOTER_WALLETS.map((wallet) => (
            <li key={wallet}>
              <Badge variant="outline" className="uppercase tracking-wider">
                {wallet}
              </Badge>
            </li>
          ))}
        </ul>
        <p className="text-tiny text-muted-foreground">{FOOTER_BRAND.copyright}</p>
      </div>
    </footer>
  );
}
