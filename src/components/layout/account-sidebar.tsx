import { Link } from '@tanstack/react-router';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { UnavailableItem } from './unavailable-item';

export type AccountSection = 'perfil' | 'carteiras' | 'favoritos';

const SECTIONS: Array<{
  id: AccountSection;
  label: string;
  to: '/perfil' | '/carteiras' | '/favoritos';
}> = [
  { id: 'perfil', label: 'Dados do perfil', to: '/perfil' },
  { id: 'carteiras', label: 'Carteiras', to: '/carteiras' },
  { id: 'favoritos', label: 'Lista de interesse', to: '/favoritos' },
];

/** Fora do escopo da entrega (§3): visíveis, indisponíveis. */
const UNAVAILABLE = ['Atividade', 'Ofertas', 'Arquivos baixados', 'Suporte'];

export interface AccountSidebarProps {
  active: AccountSection | null;
  onSignOut?: () => void;
  className?: string;
}

const itemClasses =
  'flex min-h-11 items-center whitespace-nowrap rounded-md px-3 text-body text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-bold aria-[current=page]:text-foreground md:border-l-2 md:border-transparent md:aria-[current=page]:border-primary';

/** Navegação da área de conta: coluna no desktop, lista rolável no mobile. */
export function AccountSidebar({ active, onSignOut, className }: AccountSidebarProps) {
  return (
    <nav aria-label="Minha conta" className={cn('md:w-56', className)}>
      <h2 className="mb-3 hidden text-body-lg font-bold md:block">Meu perfil</h2>
      <ul className="-mx-6 flex gap-1 overflow-x-auto px-6 pb-2 md:mx-0 md:flex-col md:overflow-visible md:px-0">
        {SECTIONS.map((section) => (
          <li key={section.id}>
            <Link
              to={section.to}
              className={itemClasses}
              aria-current={active === section.id ? 'page' : undefined}
            >
              {section.label}
            </Link>
          </li>
        ))}
        {UNAVAILABLE.map((label) => (
          <li key={label} className="hidden md:block">
            <UnavailableItem className="flex min-h-11 items-center px-3 text-body">
              {label}
            </UnavailableItem>
          </li>
        ))}
        {onSignOut && (
          <li>
            <Button
              variant="ghost"
              className="min-h-11 w-full justify-start px-3"
              onClick={onSignOut}
            >
              <LogOut aria-hidden="true" /> Sair
            </Button>
          </li>
        )}
      </ul>
    </nav>
  );
}
