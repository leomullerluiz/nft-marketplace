import { Linkedin, Mail, Twitter } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { CopyButton } from './copy-button';

interface ShareLinksProps {
  url: string;
  title: string;
  className?: string;
}

function ShareLink({ href, label, icon }: { href: string; label: string; icon: ReactNode }) {
  const external = href.startsWith('http');
  return (
    <a
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      className="flex size-9 items-center justify-center rounded-full border border-input-strong text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:size-11"
    >
      {icon}
      <span className="sr-only">
        {label}
        {external && ' (abre em nova aba)'}
      </span>
    </a>
  );
}

/** Compartilhar: LinkedIn, e-mail, X e copiar link. */
export function ShareLinks({ url, title, className }: ShareLinksProps) {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)}>
      <p className="text-caption text-muted-foreground">Compartilhar</p>
      <ul className="flex items-center gap-2" aria-label="Compartilhar">
        <li>
          <ShareLink
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
            label="Compartilhar no LinkedIn"
            icon={<Linkedin aria-hidden="true" className="size-4" />}
          />
        </li>
        <li>
          <ShareLink
            href={`mailto:?subject=${encodedTitle}&body=${encodedUrl}`}
            label="Compartilhar por e-mail"
            icon={<Mail aria-hidden="true" className="size-4" />}
          />
        </li>
        <li>
          <ShareLink
            href={`https://x.com/intent/post?url=${encodedUrl}&text=${encodedTitle}`}
            label="Compartilhar no X"
            icon={<Twitter aria-hidden="true" className="size-4" />}
          />
        </li>
        <li>
          <CopyButton value={url} label="Copiar link" />
        </li>
      </ul>
    </div>
  );
}
