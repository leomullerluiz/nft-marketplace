import { describe, expect, it } from 'vitest';
import { firstMessage, issuesOf } from '@/test/zod-helpers';
import { sampleAuthResponse, sampleProfile } from '@/test/contract-samples';
import {
  AuthResponseSchema,
  AVATAR_MAX_BYTES,
  AvatarFileSchema,
  ChangePasswordFormSchema,
  ChangePasswordInputSchema,
  DisplayNameSchema,
  EmailSchema,
  EnsNameSchema,
  EvmAddressSchema,
  LoginInputSchema,
  NewsletterInputSchema,
  NoteSchema,
  PASSWORD_REQUIREMENTS,
  PasswordSchema,
  ProfileSchema,
  RegisterFormSchema,
  RegisterInputSchema,
  SolanaAddressSchema,
  UpdateProfileInputSchema,
  UsernameSchema,
} from './index';

describe('campos', () => {
  it('e-mail: normaliza e explica o erro em pt-BR', () => {
    expect(EmailSchema.parse('  Ana@Kurio.DEV ')).toBe('ana@kurio.dev');
    expect(firstMessage(EmailSchema, 'ana@')).toBe('Informe um e-mail válido');
  });

  it.each([
    ['an', 'O nome de usuário precisa ter ao menos 3 caracteres'],
    ['a'.repeat(21), 'O nome de usuário pode ter no máximo 20 caracteres'],
    ['Ana', 'Use apenas letras minúsculas, números e _'],
    ['ana lima', 'Use apenas letras minúsculas, números e _'],
  ])('usuário %j → %s', (value, message) => {
    expect(firstMessage(UsernameSchema, value)).toBe(message);
  });

  it('usuário válido', () => {
    expect(UsernameSchema.parse('ana_lima_2026')).toBe('ana_lima_2026');
  });

  it.each([
    ['Ab1!', 'A senha precisa ter ao menos 8 caracteres'],
    ['12345678!', 'A senha precisa ter ao menos uma letra'],
    ['abcdefgh!', 'A senha precisa ter ao menos um número'],
    ['abcdefg1', 'A senha precisa ter ao menos um símbolo'],
  ])('senha %j → %s', (value, message) => {
    expect(firstMessage(PasswordSchema, value)).toBe(message);
  });

  it('requisitos de senha exibidos batem com o schema', () => {
    const valid = 'Kurio@2026';
    expect(PasswordSchema.safeParse(valid).success).toBe(true);
    expect(PASSWORD_REQUIREMENTS.every((req) => req.test(valid))).toBe(true);
    expect(PASSWORD_REQUIREMENTS.filter((req) => !req.test('abc')).map((r) => r.id)).toEqual([
      'length',
      'number',
      'symbol',
    ]);
  });

  it('nome de exibição de 2 a 40 caracteres', () => {
    expect(DisplayNameSchema.parse('  Ana Lima ')).toBe('Ana Lima');
    expect(DisplayNameSchema.safeParse('A').success).toBe(false);
  });

  it('ENS: completa ".eth" e normaliza para minúsculas', () => {
    expect(EnsNameSchema.parse('Nova.Kurio')).toBe('nova.kurio.eth');
    expect(EnsNameSchema.parse('ana.eth')).toBe('ana.eth');
    expect(EnsNameSchema.parse('  ANA ')).toBe('ana.eth');
  });

  it('ENS com subdomínio, como no Figma ("nova.kurio.eth")', () => {
    expect(EnsNameSchema.parse('nova.kurio.eth')).toBe('nova.kurio.eth');
    expect(EnsNameSchema.parse('a.b.c')).toBe('a.b.c.eth');
  });

  it.each(['ab', 'nome com espaço', 'a'.repeat(64), 'nova..kurio', '.kurio', 'kurio.', 'ana_lima'])(
    'ENS inválido: %j',
    (value) => {
      expect(firstMessage(EnsNameSchema, value)).toMatch(/3 a 63/);
    },
  );

  it('endereços EVM e Solana', () => {
    expect(EvmAddressSchema.safeParse('0xA91F00000000000000000000000000000000E82C').success).toBe(
      true,
    );
    expect(EvmAddressSchema.safeParse('0xA91F').success).toBe(false);
    expect(EvmAddressSchema.safeParse(`0x${'g'.repeat(40)}`).success).toBe(false);
    expect(
      SolanaAddressSchema.safeParse('7Np41oeYqPefeNQEHSv1UDhYrehxin3NStELsSKCT4K2').success,
    ).toBe(true);
    expect(SolanaAddressSchema.safeParse('0OIl0OIl0OIl0OIl0OIl0OIl0OIl0OIl').success).toBe(false);
  });

  it('observação até 280 caracteres', () => {
    expect(NoteSchema.safeParse('x'.repeat(280)).success).toBe(true);
    expect(firstMessage(NoteSchema, 'x'.repeat(281))).toBe('Use no máximo 280 caracteres');
  });
});

describe('autenticação', () => {
  it('resposta de sessão', () => {
    expect(AuthResponseSchema.safeParse(sampleAuthResponse()).success).toBe(true);
  });

  it('login exige senha e normaliza e-mail', () => {
    expect(LoginInputSchema.parse({ email: 'ANA@kurio.dev', password: 'x' }).email).toBe(
      'ana@kurio.dev',
    );
    expect(issuesOf(LoginInputSchema, { email: 'ana@kurio.dev', password: '' })).toEqual({
      password: ['Informe a senha'],
    });
  });

  it('cadastro: confirmação diferente aponta para o campo de confirmação', () => {
    const form = {
      username: 'novo',
      email: 'novo@kurio.dev',
      password: 'Kurio@2026',
      confirmPassword: 'Kurio@2027',
    };
    expect(issuesOf(RegisterFormSchema, form)).toEqual({
      confirmPassword: ['As senhas não conferem'],
    });
    expect(RegisterFormSchema.safeParse({ ...form, confirmPassword: 'Kurio@2026' }).success).toBe(
      true,
    );
  });

  it('corpo do cadastro não leva a confirmação de senha', () => {
    const body = RegisterInputSchema.parse({
      username: 'novo',
      email: 'novo@kurio.dev',
      password: 'Kurio@2026',
      confirmPassword: 'Kurio@2026',
    });
    expect(body).not.toHaveProperty('confirmPassword');
  });
});

describe('perfil', () => {
  it('perfil válido', () => {
    expect(ProfileSchema.safeParse(sampleProfile()).success).toBe(true);
  });

  it('atualização normaliza ENS e exige versão', () => {
    const input = UpdateProfileInputSchema.parse({
      displayName: 'Ana',
      username: 'ana',
      email: 'ana@kurio.dev',
      ensName: 'Ana',
      walletNickname: 'Principal',
      version: 3,
    });
    expect(input.ensName).toBe('ana.eth');
    expect(issuesOf(UpdateProfileInputSchema, { ...input, version: 0 })).toHaveProperty('version');
  });

  it('troca de senha: nova igual à atual e confirmação diferente', () => {
    expect(
      issuesOf(ChangePasswordInputSchema, {
        currentPassword: 'Kurio@2026',
        newPassword: 'Kurio@2026',
      }),
    ).toEqual({ newPassword: ['A nova senha precisa ser diferente da atual'] });
    expect(
      issuesOf(ChangePasswordFormSchema, {
        currentPassword: 'Kurio@2026',
        newPassword: 'Nova@2027x',
        confirmNewPassword: 'Nova@2027y',
      }),
    ).toEqual({ confirmNewPassword: ['As senhas não conferem'] });
  });

  it('avatar: tipo e tamanho', () => {
    const png = new File(['x'], 'a.png', { type: 'image/png' });
    const gif = new File(['x'], 'a.gif', { type: 'image/gif' });
    const big = new File([new Uint8Array(AVATAR_MAX_BYTES + 1)], 'a.webp', { type: 'image/webp' });
    expect(AvatarFileSchema.safeParse(png).success).toBe(true);
    expect(firstMessage(AvatarFileSchema, gif)).toBe('Use uma imagem PNG, JPG ou WebP');
    expect(firstMessage(AvatarFileSchema, big)).toBe('A imagem pode ter no máximo 2 MB');
    expect(firstMessage(AvatarFileSchema, 'a.png')).toBe('Selecione uma imagem');
  });

  it('newsletter usa a mesma regra de e-mail', () => {
    expect(NewsletterInputSchema.safeParse({ email: 'x' }).success).toBe(false);
  });
});
