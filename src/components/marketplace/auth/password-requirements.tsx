import { Check, Circle } from 'lucide-react';
import { PASSWORD_REQUIREMENTS } from '@/contracts';
import { cn } from '@/lib/utils';

/** Requisitos da senha em texto (não só cor), atualizados enquanto digita. */
export function PasswordRequirements({ password }: { password: string }) {
  return (
    <ul aria-label="Requisitos da senha" className="grid gap-1 text-caption sm:grid-cols-2">
      {PASSWORD_REQUIREMENTS.map((requirement) => {
        const met = requirement.test(password);
        const Icon = met ? Check : Circle;
        return (
          <li
            key={requirement.id}
            className={cn(
              'flex items-center gap-1.5',
              met ? 'text-success' : 'text-muted-foreground',
            )}
          >
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            {requirement.label}
            <span className="sr-only">{met ? ' (atendido)' : ' (pendente)'}</span>
          </li>
        );
      })}
    </ul>
  );
}
