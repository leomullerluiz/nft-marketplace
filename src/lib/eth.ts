/**
 * Valores em ETH como strings decimais, com aritmética exata em wei (bigint,
 * 18 casas). Nunca usar `number` para dinheiro: `0.1 + 0.2 !== 0.3`.
 *
 * - Mocks usam estas funções para calcular cotação e pedido.
 * - O cliente usa só para exibir e comparar (ex.: preço anterior vs atual);
 *   totais exibidos vêm sempre da API.
 */
import { z } from 'zod';

export const ETH_DECIMALS = 18;
const WEI_PER_ETH = 10n ** BigInt(ETH_DECIMALS);
const BPS_DENOMINATOR = 10_000n;
const ETH_PATTERN = /^\d+(\.\d{1,18})?$/;

/** String decimal não negativa com até 18 casas ("1.19", "26.846", "0"). */
export const EthStringSchema = z
  .string()
  .regex(ETH_PATTERN, 'Valor em ETH inválido')
  .brand<'EthString'>();

export type EthString = z.infer<typeof EthStringSchema>;

export class InvalidEthError extends Error {
  constructor(value: unknown) {
    super(`Valor em ETH inválido: ${JSON.stringify(value)}`);
    this.name = 'InvalidEthError';
  }
}

export class NegativeAmountError extends Error {
  constructor(operation: string) {
    super(`Resultado negativo em ${operation}: valores em ETH não podem ser negativos.`);
    this.name = 'NegativeAmountError';
  }
}

export function isEthString(value: unknown): value is EthString {
  return typeof value === 'string' && ETH_PATTERN.test(value);
}

/** Cria um EthString a partir de texto já no formato canônico (lança se inválido). */
export function eth(value: string): EthString {
  if (!isEthString(value)) throw new InvalidEthError(value);
  return value;
}

export const ZERO_ETH = eth('0');

export function toWei(value: EthString): bigint {
  const [integer = '0', fraction = ''] = value.split('.');
  return BigInt(integer) * WEI_PER_ETH + BigInt(fraction.padEnd(ETH_DECIMALS, '0'));
}

/** Forma canônica: sem zeros à esquerda nem à direita ("12.30" → "12.3", "2.0" → "2"). */
export function fromWei(wei: bigint): EthString {
  if (wei < 0n) throw new NegativeAmountError('fromWei');
  const integer = wei / WEI_PER_ETH;
  const fraction = (wei % WEI_PER_ETH).toString().padStart(ETH_DECIMALS, '0').replace(/0+$/, '');
  return (fraction ? `${integer}.${fraction}` : `${integer}`) as EthString;
}

/** Normaliza para a forma canônica ("012.300" → "12.3"). */
export function normalizeEth(value: EthString): EthString {
  return fromWei(toWei(value));
}

export function add(a: EthString, b: EthString): EthString {
  return fromWei(toWei(a) + toWei(b));
}

export function sum(values: readonly EthString[]): EthString {
  return fromWei(values.reduce((total, value) => total + toWei(value), 0n));
}

/** a − b. Lança `NegativeAmountError` se b > a (desconto nunca passa do subtotal). */
export function sub(a: EthString, b: EthString): EthString {
  const result = toWei(a) - toWei(b);
  if (result < 0n) throw new NegativeAmountError('sub');
  return fromWei(result);
}

function assertQuantity(quantity: number): void {
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new RangeError(`Quantidade deve ser um inteiro não negativo: ${quantity}`);
  }
}

/** Preço × quantidade inteira. */
export function mul(value: EthString, quantity: number): EthString {
  assertQuantity(quantity);
  return fromWei(toWei(value) * BigInt(quantity));
}

/** Percentual em basis points (1000 = 10%), arredondado para baixo em wei. */
export function percentOf(value: EthString, basisPoints: number): EthString {
  if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > 10_000) {
    throw new RangeError(`Basis points devem ser inteiros entre 0 e 10000: ${basisPoints}`);
  }
  return fromWei((toWei(value) * BigInt(basisPoints)) / BPS_DENOMINATOR);
}

export function compare(a: EthString, b: EthString): -1 | 0 | 1 {
  const diff = toWei(a) - toWei(b);
  return diff === 0n ? 0 : diff > 0n ? 1 : -1;
}

export function isZero(value: EthString): boolean {
  return toWei(value) === 0n;
}

export function minEth(a: EthString, b: EthString): EthString {
  return compare(a, b) <= 0 ? a : b;
}

/**
 * Interpreta texto digitado pelo usuário (filtro de preço): aceita vírgula ou
 * ponto como separador decimal. Retorna `null` se não for um valor válido.
 */
export function parseEthInput(text: string): EthString | null {
  const candidate = text.trim().replace(',', '.');
  if (!isEthString(candidate)) return null;
  return normalizeEth(candidate);
}

export interface FormatEthOptions {
  /** Completa com zeros até este número de casas ("0" → "0.00"). */
  minDecimals?: number;
  /** Casas exibidas no máximo; o excedente é truncado, nunca arredondado para cima. */
  maxDecimals?: number;
  /** Inclui o sufixo " ETH" (padrão: true). */
  unit?: boolean;
}

/**
 * Texto para a interface. Sempre com ponto (como no Figma), sem separador de
 * milhar. Valores com mais casas que `maxDecimals` (padrão 6) são truncados;
 * use `isEthTruncated` + `formatEthFull` para expor o valor completo em `title`.
 */
export function formatEth(value: EthString, options: FormatEthOptions = {}): string {
  const { minDecimals = 0, maxDecimals = 6, unit = true } = options;
  const [integer, fraction = ''] = normalizeEth(value).split('.');
  let shown = fraction.slice(0, maxDecimals);
  const truncated = shown.length < fraction.length;

  if (truncated && /^0*$/.test(shown) && integer === '0') {
    const smallest = maxDecimals > 0 ? `0.${'0'.repeat(maxDecimals - 1)}1` : '1';
    return `< ${smallest}${unit ? ' ETH' : ''}`;
  }

  shown = shown.replace(/0+$/, '').padEnd(minDecimals, '0');
  const text = shown ? `${integer}.${shown}` : `${integer}`;
  return unit ? `${text} ETH` : text;
}

export function isEthTruncated(value: EthString, maxDecimals = 6): boolean {
  const fraction = normalizeEth(value).split('.')[1] ?? '';
  return fraction.length > maxDecimals;
}

/** Valor completo, sem truncar (para `title`/`aria-label`). */
export function formatEthFull(value: EthString): string {
  return `${normalizeEth(value)} ETH`;
}

/**
 * Texto para leitura em voz (pt-BR): decimal com vírgula. Sem isso,
 * "1.206 ETH" é lido como "mil duzentos e seis".
 */
export function speakNumbers(text: string): string {
  return text.replace(/(\d)\.(\d)/g, '$1,$2');
}

/** Valor em ETH para leitores de tela ("1,19 ETH"; "menos de 0,000001 ETH"). */
export function formatEthSpoken(value: EthString, options: FormatEthOptions = {}): string {
  return speakNumbers(formatEth(value, options).replace(/^< /, 'menos de '));
}
