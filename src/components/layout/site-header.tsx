import { Link } from '@tanstack/react-router';
import { ChevronDown, LogOut, Search, ShoppingBag, User as UserIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Wordmark } from './basics';
import { UnavailableItem } from './unavailable-item';
import { cartLabel } from './cart-label';

export type HeaderNavItem = 'inicio' | 'mercado';

export interface HeaderUser {
  displayName: string;
  avatarUrl: string | null;
}

export interface SiteHeaderProps {
  /** Item ativo (`null` nas telas de conta, como pede o comentário #14 do Figma). */
  activeNav: HeaderNavItem | null;
  cartCount: number;
  user: HeaderUser | null;
  /** Caminho atual: o diálogo de login abre sobre ele e volta para cá. */
  currentHref: string;
  onSearch: (term: string) => void;
  onSignOut?: () => void;
  defaultSearch?: string;
  className?: string;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const navLinkClasses =
  'relative py-2 text-body font-medium text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:font-bold aria-[current=page]:text-primary aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-0 aria-[current=page]:after:-bottom-px aria-[current=page]:after:h-0.5 aria-[current=page]:after:bg-primary';

/**
 * O `Link` marca `aria-current` sozinho quando ativo; com o hash na comparação,
 * Início (`/`) e Mercado (`/#catalogo`) não ficam ativos ao mesmo tempo.
 */
const HOME_ACTIVE = { exact: true, includeHash: true, includeSearch: false } as const;

export function SiteHeader({
  activeNav,
  cartCount,
  user,
  currentHref,
  onSearch,
  onSignOut,
  defaultSearch = '',
  className,
}: SiteHeaderProps) {
  const [term, setTerm] = useState(defaultSearch);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch(term.trim());
  };

  return (
    <header className={cn('hidden border-b border-border md:block', className)}>
      <div className="container flex h-20 items-center gap-6 lg:gap-10">
        <Link to="/" className="shrink-0 rounded-sm" aria-label="Kurio, página inicial">
          <Wordmark />
        </Link>

        <nav aria-label="Principal" className="flex items-center gap-6">
          <Link
            to="/"
            activeOptions={HOME_ACTIVE}
            className={navLinkClasses}
            aria-current={activeNav === 'inicio' ? 'page' : undefined}
          >
            Início
          </Link>
          <Link
            to="/"
            hash="catalogo"
            activeOptions={HOME_ACTIVE}
            className={navLinkClasses}
            aria-current={activeNav === 'mercado' ? 'page' : undefined}
          >
            Mercado
          </Link>
          <UnavailableItem className="py-2 text-body">Criadores</UnavailableItem>
          <UnavailableItem className="py-2 text-body">Aprenda</UnavailableItem>
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <form
            role="search"
            aria-label="Busca do site"
            onSubmit={submit}
            className="hidden lg:block"
          >
            <label htmlFor="busca-header" className="sr-only">
              Buscar NFTs
            </label>
            <Input
              id="busca-header"
              type="search"
              placeholder="Buscar NFTs, coleções…"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              className="w-56 xl:w-64"
              endAdornment={
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label="Buscar"
                >
                  <Search />
                </Button>
              }
            />
          </form>
          <Button asChild variant="ghost" size="icon" className="lg:hidden">
            <Link to="/" hash="catalogo" aria-label="Buscar no catálogo">
              <Search />
            </Link>
          </Button>

          <Button asChild variant="ghost" size="icon" className="relative">
            <Link to="/carrinho" aria-label={cartLabel(cartCount)}>
              <ShoppingBag />
              {cartCount > 0 && (
                <Badge variant="counter" aria-hidden="true" className="absolute -right-1 -top-1">
                  {cartCount > 99 ? '99+' : cartCount}
                </Badge>
              )}
            </Link>
          </Button>

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 px-2">
                  {/* Nome pelo conteúdo ("Menu da conta de <nome>"): sem aria-label, as iniciais não conflitam com o rótulo. */}
                  <span className="sr-only">Menu da conta de</span>{' '}
                  <Avatar className="size-8" aria-hidden="true">
                    {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
                    <AvatarFallback className="bg-muted text-caption font-bold">
                      {initials(user.displayName)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="sr-only xl:not-sr-only xl:max-w-32 xl:truncate">
                    {user.displayName}
                  </span>
                  <ChevronDown aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate">{user.displayName}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/perfil">
                    <UserIcon aria-hidden="true" /> Meu perfil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/carteiras">Carteiras</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/favoritos">Lista de interesse</Link>
                </DropdownMenuItem>
                {onSignOut && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={onSignOut}>
                      <LogOut aria-hidden="true" /> Sair
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild>
              {/* Abre o diálogo sobre a tela atual (`?auth=entrar`), sem sair dela. */}
              <Link
                to="."
                search={(prev) => ({ ...prev, auth: 'entrar', redirect: currentHref })}
                hash={(prev) => prev ?? ''}
              >
                Entrar
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
