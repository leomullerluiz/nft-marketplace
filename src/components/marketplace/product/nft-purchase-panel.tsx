import { AlertCircle, Heart, ShoppingBag } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Edition, EditionId, NftDetail } from '@/contracts';
import { cn } from '@/lib/utils';
import { PriceTag } from '../catalog/price-tag';
import { EditionSelector } from './edition-selector';
import { NftMetaList } from './nft-meta-list';
import { QuantityStepper } from './quantity-stepper';
import { RatingStars } from './rating-stars';
import { ShareLinks } from './share-links';

export type PurchaseUnavailableReason = 'sold-out' | 'cart-limit' | null;

export interface NftPurchasePanelProps {
  nft: NftDetail;
  /** `mobile`: painel arredondado + barra fixa inferior com quantidade e compra. */
  variant?: 'desktop' | 'mobile';
  selectedEdition: Edition | undefined;
  onSelectEdition: (id: EditionId) => void;
  quantity: number;
  maxQuantity: number;
  onQuantityChange: (value: number) => void;
  inCartQuantity: number;
  unavailableReason: PurchaseUnavailableReason;
  pendingAction: 'add' | 'buy' | null;
  onBuy: () => void;
  onAddToCart: () => void;
  /** Sem callback, o botão Favoritar não aparece (SPEC-12). */
  onFavorite?: () => void;
  isFavorite?: boolean;
  shareUrl: string;
  className?: string;
}

/** Texto de apoio da quantidade (limite, carrinho, esgotada). */
function QuantityHint({
  id,
  selectedEdition,
  inCartQuantity,
  unavailableReason,
}: Pick<NftPurchasePanelProps, 'selectedEdition' | 'inCartQuantity' | 'unavailableReason'> & {
  id: string;
}) {
  if (!selectedEdition) return null;
  const perOrder = Math.min(selectedEdition.available, selectedEdition.maxPerOrder);
  const parts: string[] = [];
  if (unavailableReason === 'cart-limit') parts.push('Você atingiu o limite desta edição');
  else if (unavailableReason !== 'sold-out') parts.push(`Máx. ${perOrder} por pedido`);
  if (inCartQuantity > 0) parts.push(`${inCartQuantity} já no seu carrinho`);
  if (parts.length === 0) return null;
  return (
    <p id={id} className="text-caption text-muted-foreground">
      {parts.join(' · ')}
    </p>
  );
}

/** Aviso de edição esgotada (ou de todas esgotadas). */
function SoldOutNotice({ selectedEdition }: { selectedEdition: Edition | undefined }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-md border border-coral bg-secondary p-3 text-body"
    >
      <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-coral" />
      {selectedEdition
        ? 'Esta edição está esgotada. Escolha outra edição disponível.'
        : 'Todas as edições deste NFT estão esgotadas.'}
    </p>
  );
}

/** Descrição com "Ler mais" no mobile. */
function Description({ text, collapsible }: { text: string; collapsible: boolean }) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="grid gap-1">
      <p
        id={id}
        className={cn(
          'text-body text-muted-foreground',
          collapsible && !expanded && 'line-clamp-3',
        )}
      >
        {text}
      </p>
      {collapsible && (
        <Button
          variant="link"
          size="sm"
          className="justify-self-start"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? 'Ler menos' : 'Ler mais'}
        </Button>
      )}
    </div>
  );
}

/**
 * Nome, preço, nota, descrição, edição, quantidade e compra. COMPRAR adiciona
 * e vai ao carrinho; "Adicionar ao carrinho" fica na página.
 */
export function NftPurchasePanel(props: NftPurchasePanelProps) {
  const {
    nft,
    variant = 'desktop',
    selectedEdition,
    onSelectEdition,
    quantity,
    maxQuantity,
    onQuantityChange,
    unavailableReason,
    pendingAction,
    onBuy,
    onAddToCart,
    onFavorite,
    isFavorite = false,
    shareUrl,
    className,
  } = props;
  const hintId = useId();
  const mobile = variant === 'mobile';
  const blocked = unavailableReason !== null;
  const busy = pendingAction !== null;
  const soldOut = unavailableReason === 'sold-out';

  const stepper = (
    <QuantityStepper
      value={quantity}
      max={Math.max(maxQuantity, 1)}
      onChange={onQuantityChange}
      disabled={blocked || busy}
      size={mobile ? 'sm' : 'default'}
    />
  );

  const favorite = onFavorite && (
    <Button
      type="button"
      variant="outline"
      size={mobile ? 'icon' : 'default'}
      aria-pressed={isFavorite}
      aria-label={mobile ? `Favoritar ${nft.name}` : undefined}
      onClick={onFavorite}
      className={cn(isFavorite && 'text-coral')}
    >
      <Heart className={cn(isFavorite && 'fill-current')} aria-hidden="true" />
      {!mobile && 'Favoritar'}
    </Button>
  );

  return (
    <div
      className={cn(
        'grid content-start gap-6',
        mobile && 'relative z-10 -mt-6 rounded-t-3xl bg-card p-6',
        className,
      )}
    >
      <div className="grid gap-3">
        <h1 className={cn(mobile ? 'text-title font-bold' : 'text-display-sm')}>{nft.name}</h1>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!mobile && <PriceTag value={nft.price} oldValue={nft.oldPrice} size="lg" />}
          <RatingStars value={nft.rating.value} count={nft.rating.count} compact={mobile} />
        </div>
      </div>

      <section className="grid gap-2" aria-label="Sobre este NFT">
        <h2 className="text-body-lg font-bold">Sobre este NFT</h2>
        <Description text={nft.description} collapsible={mobile} />
      </section>

      <EditionSelector
        editions={nft.editions}
        value={selectedEdition?.id}
        onChange={onSelectEdition}
      />
      {soldOut && <SoldOutNotice selectedEdition={selectedEdition} />}

      {!mobile && (
        <div className="grid gap-2">
          <p className="text-body font-bold">Quantidade</p>
          {stepper}
          <QuantityHint id={hintId} {...props} />
        </div>
      )}
      {mobile && <QuantityHint id={hintId} {...props} />}

      {!mobile && (
        <div className="flex flex-wrap gap-3">
          <Button
            size="lg"
            className="flex-1 uppercase"
            disabled={blocked || (busy && pendingAction !== 'buy')}
            loading={pendingAction === 'buy'}
            onClick={onBuy}
          >
            Comprar
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="flex-1"
            disabled={blocked || (busy && pendingAction !== 'add')}
            loading={pendingAction === 'add'}
            onClick={onAddToCart}
          >
            <ShoppingBag aria-hidden="true" />
            Adicionar ao carrinho
          </Button>
          {favorite}
        </div>
      )}

      <NftMetaList nft={nft} />
      <ShareLinks url={shareUrl} title={nft.name} />

      {mobile && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <div className="mx-auto flex max-w-md items-end gap-3">
            <div className="grid shrink-0 gap-1">
              <div className="flex items-baseline justify-between gap-2">
                <span aria-hidden="true" className="text-tiny text-muted-foreground">
                  Qtd.
                </span>
                <PriceTag value={nft.price} size="sm" />
              </div>
              {stepper}
            </div>
            <Button
              shape="pill"
              className="min-w-0 flex-1"
              disabled={blocked || (busy && pendingAction !== 'buy')}
              loading={pendingAction === 'buy'}
              onClick={onBuy}
            >
              Comprar NFT
            </Button>
            <Button
              variant="outline"
              size="icon"
              shape="pill"
              aria-label="Adicionar ao carrinho"
              disabled={blocked || (busy && pendingAction !== 'add')}
              loading={pendingAction === 'add'}
              onClick={onAddToCart}
            >
              <ShoppingBag />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
