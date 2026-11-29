import { describe, expect, it } from 'vitest';
import { issuesOf } from '@/test/zod-helpers';
import { UpdateProfileInputSchema } from './profile';

const VALID = {
  displayName: 'Ana Lima',
  username: 'ana',
  email: 'ana@kurio.dev',
  ensName: 'ana.kurio',
  walletNickname: 'Principal',
  version: 1,
};

describe('UpdateProfileInputSchema (campos do perfil)', () => {
  it('ENS sem ".eth" digitado: completa o sufixo e normaliza para minúsculas', () => {
    const parsed = UpdateProfileInputSchema.parse({ ...VALID, ensName: '  Ana.Kurio ' });
    expect(parsed.ensName).toBe('ana.kurio.eth');
    expect(UpdateProfileInputSchema.parse({ ...VALID, ensName: 'ana.eth' }).ensName).toBe(
      'ana.eth',
    );
  });

  it.each([
    [
      'nome de exibição curto',
      { displayName: 'A' },
      'O nome de exibição precisa ter ao menos 2 caracteres',
    ],
    ['usuário com maiúscula', { username: 'Ana' }, 'Use apenas letras minúsculas, números e _'],
    ['usuário curto', { username: 'an' }, 'O nome de usuário precisa ter ao menos 3 caracteres'],
    ['e-mail inválido', { email: 'ana@' }, 'Informe um e-mail válido'],
    [
      'ENS com caractere inválido',
      { ensName: 'ana_kurio' },
      'Use de 3 a 63 letras, números, hífen ou ponto (ex.: nova.kurio)',
    ],
    [
      'apelido curto',
      { walletNickname: 'P' },
      'O apelido da carteira precisa ter ao menos 2 caracteres',
    ],
    [
      'apelido longo',
      { walletNickname: 'x'.repeat(31) },
      'O apelido da carteira pode ter no máximo 30 caracteres',
    ],
  ])('%s', (_label, patch, message) => {
    const messages = Object.values(
      issuesOf(UpdateProfileInputSchema, { ...VALID, ...patch }),
    ).flat();
    expect(messages).toContain(message);
  });

  it('exige a versão (controle de concorrência)', () => {
    const { version: _version, ...withoutVersion } = VALID;
    expect(UpdateProfileInputSchema.safeParse(withoutVersion).success).toBe(false);
  });
});
