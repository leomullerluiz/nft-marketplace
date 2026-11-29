import { useId, type ReactNode } from 'react';
import { CATALOG_SORTS, CATALOG_TABS } from '@/app/search-params';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  CATALOG_SORT_LABELS,
  CATALOG_TAB_LABELS,
  type CatalogSortValue,
  type CatalogTabValue,
} from './catalog-labels';

export interface CatalogToolbarProps {
  tab: CatalogTabValue;
  sort: CatalogSortValue;
  onTabChange: (tab: CatalogTabValue) => void;
  onSortChange: (sort: CatalogSortValue) => void;
  /** Resultados: ficam no painel da aba ativa. */
  children?: ReactNode;
  className?: string;
}

/**
 * Abas do catálogo + "Ordenar por". Ativação manual das abas (Enter/Espaço):
 * navegar com as setas não dispara uma busca por aba.
 */
export function CatalogToolbar({
  tab,
  sort,
  onTabChange,
  onSortChange,
  children,
  className,
}: CatalogToolbarProps) {
  const sortLabelId = useId();
  return (
    <Tabs
      value={tab}
      onValueChange={(value) => onTabChange(value as CatalogTabValue)}
      activationMode="manual"
      className={cn('min-w-0', className)}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <TabsList aria-label="Seções do catálogo" className="max-w-full">
          {CATALOG_TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {CATALOG_TAB_LABELS[value]}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="flex min-w-0 items-center gap-2">
          <span id={sortLabelId} className="shrink-0 text-caption text-muted-foreground">
            Ordenar por
          </span>
          <Select value={sort} onValueChange={(value) => onSortChange(value as CatalogSortValue)}>
            <SelectTrigger aria-labelledby={sortLabelId} className="w-full min-w-0 sm:w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATALOG_SORTS.map((value) => (
                <SelectItem key={value} value={value}>
                  {CATALOG_SORT_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {CATALOG_TABS.map((value) => (
        <TabsContent key={value} value={value} className="mt-6 focus-visible:ring-offset-4">
          {value === tab ? children : null}
        </TabsContent>
      ))}
    </Tabs>
  );
}
