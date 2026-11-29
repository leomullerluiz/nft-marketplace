import { Link } from '@tanstack/react-router';
import { Compass, Heart, Home, ShoppingBag, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { cartLabel } from './cart-label';

export type MobileNavItem = 'inicio' | 'favoritos' | 'carrinho' | 'perfil';

export interface MobileBottomNavProps {
  active: MobileNavItem | null;
  cartCount: number;
  className?: string;
}

const itemClasses =
  'flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-md text-tiny text-muted-foreground aria-[current=page]:text-primary';

/** Início (`/`) e Explorar (`/#catalogo`) não ficam ativos juntos (o `Link` marca `aria-current`). */
const HOME_ACTIVE = { exact: true, includeHash: true, includeSearch: false } as const;

/** Barra inferior fixa do mobile (Figma): 4 destinos + "Explorar" central. */
export function MobileBottomNav({ active, cartCount, className }: MobileBottomNavProps) {
  const current = (item: MobileNavItem) => (active === item ? ('page' as const) : undefined);
  return (
    <nav
      data-fixed-bar="nav"
      aria-label="Navegação inferior"
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden',
        className,
      )}
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
        <li className="flex justify-center">
          <Link
            to="/"
            activeOptions={HOME_ACTIVE}
            className={itemClasses}
            aria-current={current('inicio')}
          >
            <Home aria-hidden="true" className="size-5" />
            Início
          </Link>
        </li>
        <li className="flex justify-center">
          <Link to="/favoritos" className={itemClasses} aria-current={current('favoritos')}>
            <Heart aria-hidden="true" className="size-5" />
            Favoritos
          </Link>
        </li>
        <li className="flex justify-center">
          {/* Função do botão central não definida no Figma (#8): leva à busca/filtros do catálogo. */}
          <Link
            to="/"
            hash="catalogo"
            activeOptions={HOME_ACTIVE}
            aria-label="Explorar catálogo"
            className="-mt-8 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-black/40"
          >
            <Compass aria-hidden="true" className="size-6" />
          </Link>
        </li>
        <li className="flex justify-center">
          {/* Badge fora do link: o nome "Carrinho, 3 itens" contém o texto visível. */}
          <div className="relative">
            <Link
              to="/carrinho"
              className={itemClasses}
              aria-current={current('carrinho')}
              aria-label={cartLabel(cartCount)}
            >
              <ShoppingBag aria-hidden="true" className="size-5" />
              Carrinho
            </Link>
            {cartCount > 0 && (
              <Badge
                variant="counter"
                aria-hidden="true"
                className="pointer-events-none absolute -right-1 top-0"
              >
                {cartCount > 99 ? '99+' : cartCount}
              </Badge>
            )}
          </div>
        </li>
        <li className="flex justify-center">
          <Link to="/perfil" className={itemClasses} aria-current={current('perfil')}>
            <User aria-hidden="true" className="size-5" />
            Perfil
          </Link>
        </li>
      </ul>
    </nav>
  );
}
