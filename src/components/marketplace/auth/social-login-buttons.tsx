import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const UNAVAILABLE_IN_DEMO = 'Indisponível nesta demonstração';

export type SocialProvider = 'google' | 'facebook';

const PROVIDERS: Record<SocialProvider, { label: string; mark: string; color: string }> = {
  google: { label: 'Google', mark: 'G', color: 'text-[#4086F4]' },
  facebook: { label: 'Facebook', mark: 'f', color: 'text-[#3B5999]' },
};

interface SocialLoginButtonsProps {
  providers?: SocialProvider[];
  className?: string;
}

/**
 * "Ou continue com" Google/Facebook. Fora do escopo: os botões ficam
 * alcançáveis, anunciados como indisponíveis e nunca simulam sucesso.
 */
export function SocialLoginButtons({
  providers = ['google', 'facebook'],
  className,
}: SocialLoginButtonsProps) {
  const noteId = useId();
  return (
    <div className={cn('grid gap-3', className)}>
      <p className="flex items-center gap-3 text-caption text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        Ou continue com
      </p>
      <div className="grid grid-cols-2 gap-3">
        {providers.map((provider) => {
          const { label, mark, color } = PROVIDERS[provider];
          return (
            <Button
              key={provider}
              type="button"
              variant="outline"
              aria-disabled="true"
              aria-describedby={noteId}
              onClick={(event) => event.preventDefault()}
            >
              <span aria-hidden="true" className={cn('font-sans text-body-lg font-bold', color)}>
                {mark}
              </span>
              {label}
            </Button>
          );
        })}
      </div>
      <p id={noteId} className="text-center text-tiny text-muted-foreground">
        Login social: {UNAVAILABLE_IN_DEMO.toLowerCase()}.
      </p>
    </div>
  );
}
