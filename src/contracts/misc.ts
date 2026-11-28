import { z } from 'zod';
import { EmailSchema } from './fields';

/** `GET /api/health`: diagnóstico da camada de mocks. */
export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  mocks: z.boolean(),
  scenario: z.array(z.string().min(1)).min(1),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

/** Corpo de `POST /newsletter` (rodapé). Responde 202. */
export const NewsletterInputSchema = z.object({ email: EmailSchema });
export type NewsletterInput = z.infer<typeof NewsletterInputSchema>;
