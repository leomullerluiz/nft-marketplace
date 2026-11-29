import { z } from 'zod';
import { NetworkSchema, type CollectorFormValues, type Network } from '@/contracts';
import { CHECKOUT_STORAGE_PREFIX } from '../session/clear-private-session';

/** Rascunho do pagamento por usuário (sobrevive à expiração da sessão e ao refresh). */
export const checkoutDraftKey = (userId: string) => `${CHECKOUT_STORAGE_PREFIX}draft:${userId}`;

export const DRAFT_DEBOUNCE_MS = 300;

const DraftSchema = z.object({
  values: z.object({
    displayName: z.string(),
    username: z.string(),
    email: z.string(),
    ensName: z.string(),
    referralCode: z.string(),
    note: z.string(),
  }),
  walletId: z.string().nullable(),
  network: NetworkSchema.nullable(),
});

export interface CheckoutDraft {
  values: CollectorFormValues;
  walletId: string | null;
  network: Network | null;
}

export function readCheckoutDraft(userId: string): CheckoutDraft | null {
  try {
    const raw = sessionStorage.getItem(checkoutDraftKey(userId));
    if (!raw) return null;
    const parsed = DraftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeCheckoutDraft(userId: string, draft: CheckoutDraft): void {
  try {
    sessionStorage.setItem(checkoutDraftKey(userId), JSON.stringify(draft));
  } catch {
    // Storage cheio ou bloqueado: o rascunho é só conveniência.
  }
}

export function removeCheckoutDraft(userId: string): void {
  try {
    sessionStorage.removeItem(checkoutDraftKey(userId));
  } catch {
    // Nada a remover.
  }
}
