import * as React from 'react';
import { cn } from '@/lib/utils';

/** Texto disponível para leitores de tela e invisível na tela. */
const VisuallyHidden = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
  ({ className, ...props }, ref) => (
    <span ref={ref} className={cn('sr-only', className)} {...props} />
  ),
);
VisuallyHidden.displayName = 'VisuallyHidden';

export { VisuallyHidden };
