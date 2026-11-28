import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { Toaster as Sonner, toast } from 'sonner';

type ToasterProps = React.ComponentProps<typeof Sonner>;

/**
 * Toasts no tema Kurio (único, escuro). Cada tipo tem ícone próprio para o
 * estado não depender só de cor; `richColors` fica desligado.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      richColors={false}
      icons={{
        success: <CheckCircle2 aria-hidden="true" className="size-4 text-success" />,
        error: <AlertCircle aria-hidden="true" className="size-4 text-destructive-text" />,
        warning: <AlertTriangle aria-hidden="true" className="size-4 text-amber" />,
        info: <Info aria-hidden="true" className="size-4 text-accent-foreground" />,
        loading: <Loader2 aria-hidden="true" className="size-4 animate-spin" />,
      }}
      toastOptions={{
        classNames: {
          toast:
            'group toast font-sans group-[.toaster]:bg-popover group-[.toaster]:text-popover-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg',
          title: 'text-body font-medium',
          description: 'group-[.toast]:text-muted-foreground text-caption',
          actionButton:
            'group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:font-medium',
          cancelButton: 'group-[.toast]:bg-muted group-[.toast]:text-muted-foreground',
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
