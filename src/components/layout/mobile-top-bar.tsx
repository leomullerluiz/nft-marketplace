import { Link, useRouter } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface MobileTopBarProps {
  /** Título visual da barra (o `<h1>` da página continua no conteúdo). */
  title: string;
  /** Destino do voltar; sem ele, volta no histórico (ou vai à Início no acesso direto). */
  backTo?: '/' | '/carrinho' | '/perfil';
  backLabel?: string;
  /** Ação à direita (ex.: favoritar no detalhe). */
  action?: ReactNode;
  className?: string;
}

/** Barra superior das telas internas no mobile: voltar + título + ação. */
export function MobileTopBar({
  title,
  backTo,
  backLabel = 'Voltar',
  action,
  className,
}: MobileTopBarProps) {
  const router = useRouter();
  const backClasses = 'size-11 rounded-full border border-input-strong';
  return (
    <div
      className={cn(
        'grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2 px-6 pb-2 pt-6 md:hidden',
        className,
      )}
    >
      {backTo ? (
        <Button asChild variant="ghost" size="icon" className={backClasses}>
          <Link to={backTo} aria-label={backLabel}>
            <ArrowLeft />
          </Link>
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="icon"
          className={backClasses}
          aria-label={backLabel}
          onClick={() =>
            // Acesso direto (sem histórico no app): volta para a Início.
            router.history.canGoBack() ? router.history.back() : void router.navigate({ to: '/' })
          }
        >
          <ArrowLeft />
        </Button>
      )}
      <p
        className="line-clamp-2 text-balance text-center text-body-lg font-bold"
        aria-hidden="true"
      >
        {title}
      </p>
      <div className="flex justify-end">{action}</div>
    </div>
  );
}
