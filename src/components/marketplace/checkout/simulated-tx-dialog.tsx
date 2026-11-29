import { Info } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { NETWORK_LABELS, type Network } from '@/contracts';
import { useReturnFocus } from '@/lib/use-return-focus';

export interface SimulatedTxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  txHash: string;
  network: Network;
}

/** Bloco fictício, estável por hash (a transação não existe numa rede real). */
function simulatedBlock(txHash: string): number {
  return 19_000_000 + (parseInt(txHash.slice(2, 9), 16) % 1_000_000);
}

export interface SimulatedTxDetailsProps {
  txHash: string;
  network: Network;
}

/** Hash, rede, bloco e status, com o aviso de que não há registro em rede real. */
export function SimulatedTxDetails({ txHash, network }: SimulatedTxDetailsProps) {
  return (
    <>
      <dl className="grid gap-3 text-body">
        <div className="grid gap-0.5">
          <dt className="text-caption text-muted-foreground">Hash</dt>
          <dd className="break-all font-mono text-caption">{txHash}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Rede</dt>
          <dd>{NETWORK_LABELS[network]}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Bloco</dt>
          <dd className="tabular-nums">{simulatedBlock(txHash).toLocaleString('pt-BR')}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Status</dt>
          <dd className="text-success">Confirmada</dd>
        </div>
      </dl>
      <p className="flex items-start gap-2 rounded-md bg-secondary px-3 py-2 text-caption">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber" />
        Esta compra é uma simulação: não há registro desta transação no Etherscan nem em nenhuma
        rede real.
      </p>
    </>
  );
}

/**
 * "Ver no Etherscan" de uma compra simulada, em diálogo (recibo como página,
 * no mobile). No desktop o recibo já é um diálogo: a página troca o conteúdo
 * dele por `SimulatedTxDetails` em vez de empilhar outro diálogo.
 */
export function SimulatedTxDialog({ open, onOpenChange, txHash, network }: SimulatedTxDialogProps) {
  const focusReturn = useReturnFocus();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" {...focusReturn}>
        <DialogHeader>
          <DialogTitle>Transação simulada</DialogTitle>
          <DialogDescription>Dados da transação desta compra de demonstração.</DialogDescription>
        </DialogHeader>
        <SimulatedTxDetails txHash={txHash} network={network} />
      </DialogContent>
    </Dialog>
  );
}
