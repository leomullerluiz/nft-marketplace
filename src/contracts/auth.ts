import { z } from 'zod';
import { IdSchema, IsoDateSchema } from './common';
import { DisplayNameSchema, EmailSchema, PasswordSchema, UsernameSchema } from './fields';

export const UserSchema = z.object({
  id: IdSchema,
  username: z.string().min(1),
  displayName: z.string().min(1),
  email: z.email(),
  avatarUrl: z.string().min(1).nullable(),
});
export type User = z.infer<typeof UserSchema>;

/** Token opaco enviado em `Authorization: Bearer <token>`. */
export const SessionSchema = z.object({
  token: z.string().min(16),
  expiresAt: IsoDateSchema,
});
export type Session = z.infer<typeof SessionSchema>;

/** Resposta de `POST /auth/login`, `POST /auth/register` e `GET /auth/session`. */
export const AuthResponseSchema = z.object({
  user: UserSchema,
  session: SessionSchema,
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

/** Corpo de `POST /auth/login`. */
export const LoginInputSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, 'Informe a senha'),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

/** Corpo de `POST /auth/register`. */
export const RegisterInputSchema = z.object({
  username: UsernameSchema,
  email: EmailSchema,
  password: PasswordSchema,
  displayName: DisplayNameSchema.optional(),
});
export type RegisterInput = z.infer<typeof RegisterInputSchema>;

/** Formulário de cadastro: o corpo da API + confirmação de senha. */
export const RegisterFormSchema = RegisterInputSchema.extend({
  confirmPassword: z.string().min(1, 'Confirme a senha'),
}).refine((form) => form.password === form.confirmPassword, {
  message: 'As senhas não conferem',
  path: ['confirmPassword'],
});
export type RegisterForm = z.infer<typeof RegisterFormSchema>;
