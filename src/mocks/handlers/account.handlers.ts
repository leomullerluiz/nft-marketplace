import {
  AVATAR_MAX_BYTES,
  AVATAR_MIME_TYPES,
  ChangePasswordInputSchema,
  ConnectWalletInputSchema,
  NewsletterInputSchema,
  UpdateProfileInputSchema,
  UpsertSecondaryWalletInputSchema,
  UpsertWalletInputSchema,
  type HealthResponse,
} from '@/contracts';
import { revokeOtherSessions } from '../db/repositories/sessions';
import {
  findUserByEmail,
  findUserByUsername,
  toProfile,
  updateUser,
} from '../db/repositories/users';
import {
  connectWallet,
  disconnectWallet,
  listWallets,
  removeSecondaryWallet,
  savePrimaryWallet,
  saveSecondaryWallet,
} from '../db/repositories/wallets';
import { mutate } from '../db/database';
import { hashPassword, verifyPassword } from '../db/services/password';
import { getActiveScenario } from '../scenario-selection';
import { clock } from '../utils/clock';
import { MockHttpError } from '../utils/http-error';
import { noContent, ok, route } from './route';

async function toDataUrl(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:${file.type};base64,${btoa(binary)}`;
}

export const accountHandlers = [
  route('get', '/me/profile', (ctx) => ok(toProfile(ctx.requireUser()))),

  route('patch', '/me/profile', async (ctx) => {
    const user = ctx.requireUser();
    const input = await ctx.body(UpdateProfileInputSchema);
    if (input.version !== user.profileVersion) throw new MockHttpError('VERSION_CONFLICT');
    const emailOwner = findUserByEmail(input.email);
    if (emailOwner && emailOwner.id !== user.id) {
      throw new MockHttpError('EMAIL_TAKEN', {
        fieldErrors: { email: ['Este e-mail já está cadastrado'] },
      });
    }
    const usernameOwner = findUserByUsername(input.username);
    if (usernameOwner && usernameOwner.id !== user.id) {
      throw new MockHttpError('USERNAME_TAKEN', {
        fieldErrors: { username: ['Este nome de usuário já está em uso'] },
      });
    }
    const updated = updateUser(user.id, (record) => {
      record.displayName = input.displayName;
      record.username = input.username;
      record.email = input.email;
      record.ensName = input.ensName;
      record.walletNickname = input.walletNickname;
      record.profileVersion += 1;
      record.updatedAt = clock.iso();
    });
    return ok(toProfile(updated));
  }),

  route('put', '/me/avatar', async (ctx) => {
    const user = ctx.requireUser();
    let file: FormDataEntryValue | null = null;
    try {
      file = (await ctx.request.formData()).get('file');
    } catch {
      file = null;
    }
    if (!(file instanceof File)) {
      throw new MockHttpError('VALIDATION_ERROR', {
        fieldErrors: { file: ['Selecione uma imagem'] },
      });
    }
    if (!(AVATAR_MIME_TYPES as readonly string[]).includes(file.type)) {
      throw new MockHttpError('VALIDATION_ERROR', {
        fieldErrors: { file: ['Use uma imagem PNG, JPG ou WebP'] },
      });
    }
    if (file.size > AVATAR_MAX_BYTES) {
      throw new MockHttpError('VALIDATION_ERROR', {
        fieldErrors: { file: ['A imagem pode ter no máximo 2 MB'] },
      });
    }
    const avatarUrl = await toDataUrl(file);
    updateUser(user.id, (record) => {
      record.avatarUrl = avatarUrl;
      record.updatedAt = clock.iso();
    });
    return ok({ avatarUrl });
  }),

  route('delete', '/me/avatar', (ctx) => {
    updateUser(ctx.requireUser().id, (record) => {
      record.avatarUrl = null;
      record.updatedAt = clock.iso();
    });
    return noContent();
  }),

  route('post', '/me/password', async (ctx) => {
    const user = ctx.requireUser();
    const input = await ctx.body(ChangePasswordInputSchema);
    if (!(await verifyPassword(input.currentPassword, user.password))) {
      throw new MockHttpError('CURRENT_PASSWORD_INVALID', {
        fieldErrors: { currentPassword: ['A senha atual está incorreta'] },
      });
    }
    const password = await hashPassword(input.newPassword);
    updateUser(user.id, (record) => {
      record.password = password;
      record.updatedAt = clock.iso();
    });
    revokeOtherSessions(user.id, ctx.token!);
    return noContent();
  }),

  route('get', '/me/wallets', (ctx) => ok(listWallets(ctx.requireUser().id))),

  route('put', '/me/wallets/primary', async (ctx) => {
    const user = ctx.requireUser();
    return ok(savePrimaryWallet(user.id, await ctx.body(UpsertWalletInputSchema)));
  }),

  route('put', '/me/wallets/secondary', async (ctx) => {
    const user = ctx.requireUser();
    return ok(saveSecondaryWallet(user.id, await ctx.body(UpsertSecondaryWalletInputSchema)));
  }),

  route('delete', '/me/wallets/secondary', (ctx) => {
    removeSecondaryWallet(ctx.requireUser().id);
    return noContent();
  }),

  route('post', '/me/wallets/:walletId/connect', async (ctx) => {
    const user = ctx.requireUser();
    const { network } = await ctx.body(ConnectWalletInputSchema);
    return ok(connectWallet(user.id, ctx.params.walletId!, network));
  }),

  route('delete', '/me/wallets/:walletId/connection', (ctx) => {
    disconnectWallet(ctx.requireUser().id, ctx.params.walletId!);
    return noContent();
  }),

  route('post', '/newsletter', async (ctx) => {
    const { email } = await ctx.body(NewsletterInputSchema);
    mutate((db) => {
      if (!db.newsletter.includes(email)) db.newsletter.push(email);
    });
    return noContent(202);
  }),

  route('get', '/health', () =>
    ok<HealthResponse>({ status: 'ok', mocks: true, scenario: getActiveScenario() }),
  ),
];
