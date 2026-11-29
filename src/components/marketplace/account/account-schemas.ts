import type { z } from 'zod';
import { UpdateProfileInputSchema } from '@/contracts';

/** O formulário edita tudo menos a versão (a facade envia). */
export const CollectorProfileFormSchema = UpdateProfileInputSchema.omit({ version: true });
export type CollectorProfileValues = z.input<typeof CollectorProfileFormSchema>;
export type CollectorProfileOutput = z.output<typeof CollectorProfileFormSchema>;

/** Remove o sufixo para editar ("ana.kurio.eth" → "ana.kurio"). */
export function stripEnsSuffix(value: string | null | undefined): string {
  return (value ?? '').replace(/\.eth$/i, '');
}
