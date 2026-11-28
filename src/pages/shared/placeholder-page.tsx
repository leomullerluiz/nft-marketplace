import type { ReactNode } from 'react';
import { PageContainer } from '@/components/layout/basics';
import { MobileTopBar } from '@/components/layout/mobile-top-bar';

interface PlaceholderPageProps {
  title: string;
  /** Spec que entrega a tela de verdade. */
  spec: string;
  description?: string;
  /** Barra superior mobile das telas internas. */
  mobileBack?: { to?: '/' | '/carrinho' | '/perfil'; title: string };
  children?: ReactNode;
}

/**
 * Tela provisória (SPEC-07): rota, layout e navegação reais; conteúdo chega
 * na spec indicada. Os links mostram o fluxo entre as telas.
 */
export function PlaceholderPage({
  title,
  spec,
  description,
  mobileBack,
  children,
}: PlaceholderPageProps) {
  return (
    <>
      {mobileBack && <MobileTopBar title={mobileBack.title} backTo={mobileBack.to} />}
      <PageContainer className="flex min-h-[50vh] flex-col gap-4" data-placeholder="true">
        <h1 className="text-display-sm">{title}</h1>
        {description && (
          <p className="max-w-prose text-body text-muted-foreground">{description}</p>
        )}
        <p className="text-caption text-ink-secondary">Tela em construção ({spec}).</p>
        {children && <div className="flex flex-wrap gap-3 pt-2">{children}</div>}
      </PageContainer>
    </>
  );
}
