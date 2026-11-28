import type { z } from 'zod';

/** Mensagens de erro de um `safeParse`, indexadas pelo caminho ("items.0.lineTotal"). */
export function issuesOf(schema: z.ZodType, value: unknown): Record<string, string[]> {
  const result = schema.safeParse(value);
  if (result.success) return {};
  const issues: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join('.') || '(raiz)';
    (issues[key] ??= []).push(issue.message);
  }
  return issues;
}

export function firstMessage(schema: z.ZodType, value: unknown): string | undefined {
  const result = schema.safeParse(value);
  return result.success ? undefined : result.error.issues[0]?.message;
}
