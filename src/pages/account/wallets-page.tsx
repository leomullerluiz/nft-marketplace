import { Link } from '@tanstack/react-router';
import { Wallet as WalletIcon } from 'lucide-react';
import { useId, useState } from 'react';
import {
  stripEnsSuffix,
  WalletCard,
  WalletForm,
  type AccountSubmitResult,
} from '@/components/marketplace/account';
import { EmptyState, ErrorState } from '@/components/marketplace/shared/states';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useReturnFocus } from '@/lib/use-return-focus';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import type { Wallet } from '@/contracts';
import { useWalletsFacade, type WalletResult } from '@/facades/wallets';

function toFormResult(result: WalletResult<unknown>): AccountSubmitResult {
  if (result.ok) return { ok: true };
  return { ok: false, message: result.error.message, fieldErrors: result.error.fieldErrors };
}

/** Valores do formulário a partir de uma carteira salva (ENS sem `.eth`). */
function formValues(wallet: Wallet | null | undefined) {
  if (!wallet) return undefined;
  return {
    label: wallet.label,
    provider: wallet.provider,
    network: wallet.network,
    address: wallet.address,
    ensName: stripEnsSuffix(wallet.ensName),
  };
}

function WalletsSkeleton() {
  return (
    <SkeletonGroup label="Carregando carteiras…" className="grid gap-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="grid gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-24 w-full" />
    </SkeletonGroup>
  );
}

/** Carteiras principal e secundária (opções no pagamento). */
export function WalletsPage({ returnTo }: { returnTo?: '/checkout/pagamento' } = {}) {
  const wallets = useWalletsFacade();
  const sameAsPrimaryId = useId();
  const [secondaryMode, setSecondaryMode] = useState<'view' | 'form'>('view');
  const [confirmRemove, setConfirmRemove] = useState(false);
  // Marca na hora ao clicar; volta se o servidor recusar.
  const [sameOptimistic, setSameOptimistic] = useState<boolean | null>(null);
  // Aberto por item de menu: o foco volta ao menu da carteira (ou ao título, se ela saiu).
  const removeFocusReturn = useReturnFocus(
    () =>
      document.querySelector<HTMLElement>(
        '[aria-label^="Ações da carteira"][data-slot="secondary"]',
      ) ?? document.getElementById('carteira-secundaria'),
  );
  const primary = wallets.data?.primary ?? null;
  const secondary = wallets.data?.secondary ?? null;

  const saveSecondary = async (input: Parameters<typeof wallets.saveSecondary>[0]) => {
    const result = await wallets.saveSecondary(input);
    if (result.ok) {
      setSecondaryMode('view');
      setSameOptimistic(null);
    }
    return toFormResult(result);
  };

  return (
    <div className="grid gap-10">
      <div className="grid gap-2">
        <h1 className="text-display-sm">Carteiras</h1>
        <p className="max-w-prose text-body text-muted-foreground">
          Estas carteiras ficam disponíveis no pagamento e para receber NFTs comprados.
        </p>
        {returnTo && primary && (
          <Button asChild variant="outline" className="justify-self-start">
            <Link to={returnTo}>Voltar ao pagamento</Link>
          </Button>
        )}
      </div>

      {wallets.view === 'loading' && <WalletsSkeleton />}
      {wallets.view === 'error' && (
        <ErrorState
          title="Não foi possível carregar as carteiras"
          description={wallets.error?.message}
          onRetry={wallets.retry}
        />
      )}

      {wallets.data && (
        <>
          <section aria-labelledby="carteira-principal" className="grid gap-6">
            <h2 id="carteira-principal" className="text-title font-bold">
              Carteira principal
            </h2>
            {!primary && (
              <div className="flex items-start gap-3 rounded-lg border border-primary bg-secondary p-4">
                <WalletIcon
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-accent-foreground"
                />
                <p className="text-body">
                  Cadastre sua carteira principal: ela é necessária para comprar e receber NFTs.
                </p>
              </div>
            )}
            <WalletForm
              // Nova versão salva: o formulário recomeça dela.
              key={primary?.updatedAt ?? 'nova'}
              defaultValues={formValues(primary)}
              pending={wallets.pending.primary}
              onSubmit={async (values) => toFormResult(await wallets.savePrimary(values))}
            />
          </section>

          <section
            aria-labelledby="carteira-secundaria"
            className="grid gap-6 border-t border-border pt-8"
          >
            <h2
              id="carteira-secundaria"
              tabIndex={-1}
              className="text-title font-bold focus:outline-none"
            >
              Carteira secundária
            </h2>
            <div className="flex items-center gap-3">
              <Checkbox
                id={sameAsPrimaryId}
                checked={sameOptimistic ?? secondary?.sameAsPrimary ?? false}
                disabled={!primary || wallets.pending.secondary}
                onCheckedChange={(checked) => {
                  if (checked === true) {
                    setSameOptimistic(true);
                    void saveSecondary({ sameAsPrimary: true }).finally(() =>
                      setSameOptimistic(null),
                    );
                  } else {
                    setSameOptimistic(false);
                    setSecondaryMode('form');
                  }
                }}
              />
              <label htmlFor={sameAsPrimaryId} className="text-body">
                Igual à carteira principal
              </label>
            </div>
            {!primary && (
              <p className="text-caption text-muted-foreground">
                Cadastre a carteira principal antes da secundária.
              </p>
            )}

            {secondaryMode === 'form' ? (
              <WalletForm
                defaultValues={secondary?.sameAsPrimary ? undefined : formValues(secondary)}
                pending={wallets.pending.secondary}
                submitLabel="Salvar carteira secundária"
                onCancel={() => {
                  setSameOptimistic(null);
                  setSecondaryMode('view');
                }}
                onSubmit={(values) => saveSecondary(values)}
              />
            ) : secondary ? (
              <WalletCard
                wallet={secondary}
                onEdit={() => setSecondaryMode('form')}
                onRemove={() => setConfirmRemove(true)}
              />
            ) : (
              primary && (
                <EmptyState
                  title="Você ainda não adicionou uma carteira secundária."
                  description="Ela fica como alternativa no pagamento."
                  action={{ label: 'Adicionar', onClick: () => setSecondaryMode('form') }}
                />
              )
            )}
          </section>

          <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
            <AlertDialogContent {...removeFocusReturn}>
              <AlertDialogHeader>
                <AlertDialogTitle>Remover carteira secundária?</AlertDialogTitle>
                <AlertDialogDescription>
                  Ela deixa de aparecer como opção no pagamento. A carteira principal continua.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={() => void wallets.removeSecondary()}>
                  Remover
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </div>
  );
}
