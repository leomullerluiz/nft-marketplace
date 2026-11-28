import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, type InputProps } from '@/components/ui/input';

export type PasswordInputProps = Omit<InputProps, 'type' | 'endAdornment'> & {
  /** Começa com a senha visível (stories). */
  defaultVisible?: boolean;
};

/**
 * Campo de senha com botão "Mostrar senha" (olho). O nome do botão é fixo e o
 * estado vai em `aria-pressed`, como pede o padrão de botão alternável.
 */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ defaultVisible = false, disabled, ...props }, ref) => {
    const [visible, setVisible] = useState(defaultVisible);
    return (
      <Input
        ref={ref}
        type={visible ? 'text' : 'password'}
        disabled={disabled}
        {...props}
        endAdornment={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Mostrar senha"
            aria-pressed={visible}
            disabled={disabled}
            onClick={() => setVisible((value) => !value)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </Button>
        }
      />
    );
  },
);
PasswordInput.displayName = 'PasswordInput';
