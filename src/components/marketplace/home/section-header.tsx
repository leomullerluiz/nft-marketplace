import { cn } from '@/lib/utils';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  align?: 'center' | 'left';
  id?: string;
  className?: string;
}

/** Título de seção (`h2`) + subtítulo. */
export function SectionHeader({
  title,
  subtitle,
  align = 'center',
  id,
  className,
}: SectionHeaderProps) {
  return (
    <div className={cn('grid gap-2', align === 'center' && 'text-center', className)}>
      <h2 id={id} className="text-heading">
        {title}
      </h2>
      {subtitle && <p className="text-body text-muted-foreground">{subtitle}</p>}
    </div>
  );
}
