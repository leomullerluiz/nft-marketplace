/**
 * Campos de formulário reaproveitados (cadastro, perfil, pagamento, carteiras),
 * com as mensagens de validação em pt-BR. Cliente e mocks validam igual.
 */
import { z } from 'zod';

export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Informe um e-mail válido'));

export const UsernameSchema = z
  .string()
  .trim()
  .min(3, 'O nome de usuário precisa ter ao menos 3 caracteres')
  .max(20, 'O nome de usuário pode ter no máximo 20 caracteres')
  .regex(/^[a-z0-9_]+$/, 'Use apenas letras minúsculas, números e _');

export const DisplayNameSchema = z
  .string()
  .trim()
  .min(2, 'O nome de exibição precisa ter ao menos 2 caracteres')
  .max(40, 'O nome de exibição pode ter no máximo 40 caracteres');

export const PasswordSchema = z
  .string()
  .min(8, 'A senha precisa ter ao menos 8 caracteres')
  .max(72, 'A senha pode ter no máximo 72 caracteres')
  .regex(/[A-Za-z]/, 'A senha precisa ter ao menos uma letra')
  .regex(/\d/, 'A senha precisa ter ao menos um número')
  .regex(/[^A-Za-z0-9]/, 'A senha precisa ter ao menos um símbolo');

/** Requisitos exibidos ao lado do campo de senha (texto, não só cor). */
export const PASSWORD_REQUIREMENTS = [
  { id: 'length', label: 'Ao menos 8 caracteres', test: (v: string) => v.length >= 8 },
  { id: 'letter', label: 'Ao menos uma letra', test: (v: string) => /[A-Za-z]/.test(v) },
  { id: 'number', label: 'Ao menos um número', test: (v: string) => /\d/.test(v) },
  { id: 'symbol', label: 'Ao menos um símbolo', test: (v: string) => /[^A-Za-z0-9]/.test(v) },
] as const;

/** Nome com subdomínios opcionais ("nova.kurio.eth"), de 3 a 63 caracteres antes de ".eth". */
const ENS_PATTERN = /^(?=[a-z0-9.-]{3,63}\.eth$)[a-z0-9-]+(\.[a-z0-9-]+)*\.eth$/;

/**
 * Nome ENS. O campo da UI tem o sufixo ".eth" fixo, então o usuário pode
 * digitar só o nome: normaliza para minúsculas e completa o sufixo.
 */
export const EnsNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => (value.endsWith('.eth') ? value : `${value}.eth`))
  .pipe(
    z
      .string()
      .regex(ENS_PATTERN, 'Use de 3 a 63 letras, números, hífen ou ponto (ex.: nova.kurio)'),
  );

/** Endereço EVM (Ethereum, Polygon). */
export const EvmAddressSchema = z
  .string()
  .trim()
  .regex(/^0x[a-fA-F0-9]{40}$/, 'Informe um endereço 0x com 40 caracteres hexadecimais');

/** Endereço Solana (base58, 32 a 44 caracteres). */
export const SolanaAddressSchema = z
  .string()
  .trim()
  .regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, 'Informe um endereço Solana válido');

export const NoteSchema = z.string().trim().max(280, 'Use no máximo 280 caracteres');
