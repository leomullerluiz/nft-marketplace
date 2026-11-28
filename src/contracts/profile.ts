import { z } from 'zod';
import { IsoDateSchema } from './common';
import {
  DisplayNameSchema,
  EmailSchema,
  EnsNameSchema,
  PasswordSchema,
  UsernameSchema,
} from './fields';

export const ProfileSchema = z.object({
  displayName: z.string().min(1),
  username: z.string().min(1),
  email: z.email(),
  ensName: z.string().min(1).nullable(),
  walletNickname: z.string().min(1).nullable(),
  avatarUrl: z.string().min(1).nullable(),
  /** Controle de concorrência: `PATCH` com versão antiga → 409 `VERSION_CONFLICT`. */
  version: z.number().int().positive(),
  updatedAt: IsoDateSchema,
});
export type Profile = z.infer<typeof ProfileSchema>;

/** Corpo de `PATCH /me/profile`. */
export const UpdateProfileInputSchema = z.object({
  displayName: DisplayNameSchema,
  username: UsernameSchema,
  email: EmailSchema,
  ensName: EnsNameSchema,
  walletNickname: z
    .string()
    .trim()
    .min(2, 'O apelido da carteira precisa ter ao menos 2 caracteres')
    .max(30, 'O apelido da carteira pode ter no máximo 30 caracteres'),
  version: z.number().int().positive(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileInputSchema>;

/** Corpo de `POST /me/password`. */
export const ChangePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1, 'Informe a senha atual'),
    newPassword: PasswordSchema,
  })
  .refine((input) => input.newPassword !== input.currentPassword, {
    message: 'A nova senha precisa ser diferente da atual',
    path: ['newPassword'],
  });
export type ChangePasswordInput = z.infer<typeof ChangePasswordInputSchema>;

/** Formulário de troca de senha: corpo da API + confirmação. */
export const ChangePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Informe a senha atual'),
    newPassword: PasswordSchema,
    confirmNewPassword: z.string().min(1, 'Confirme a nova senha'),
  })
  .refine((form) => form.newPassword !== form.currentPassword, {
    message: 'A nova senha precisa ser diferente da atual',
    path: ['newPassword'],
  })
  .refine((form) => form.newPassword === form.confirmNewPassword, {
    message: 'As senhas não conferem',
    path: ['confirmNewPassword'],
  });
export type ChangePasswordForm = z.infer<typeof ChangePasswordFormSchema>;

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

/** Arquivo de avatar (`PUT /me/avatar`, multipart campo `file`). */
export const AvatarFileSchema = z
  .instanceof(File, { message: 'Selecione uma imagem' })
  .refine((file) => (AVATAR_MIME_TYPES as readonly string[]).includes(file.type), {
    message: 'Use uma imagem PNG, JPG ou WebP',
  })
  .refine((file) => file.size <= AVATAR_MAX_BYTES, {
    message: 'A imagem pode ter no máximo 2 MB',
  });

/** Resposta de `PUT /me/avatar`. */
export const AvatarResponseSchema = z.object({ avatarUrl: z.string().min(1) });
export type AvatarResponse = z.infer<typeof AvatarResponseSchema>;
