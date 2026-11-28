import { describe, expect, it } from 'vitest';
import {
  add,
  compare,
  eth,
  EthStringSchema,
  formatEth,
  formatEthFull,
  fromWei,
  InvalidEthError,
  isEthString,
  isEthTruncated,
  isZero,
  minEth,
  mul,
  NegativeAmountError,
  normalizeEth,
  parseEthInput,
  percentOf,
  sub,
  sum,
  toWei,
  ZERO_ETH,
} from './eth';

describe('toWei / fromWei', () => {
  it.each([
    ['0', 0n, '0'],
    ['0.016', 16_000_000_000_000_000n, '0.016'],
    ['26.846', 26_846_000_000_000_000_000n, '26.846'],
    ['1.000000000000000001', 1_000_000_000_000_000_001n, '1.000000000000000001'],
    ['12.30', 12_300_000_000_000_000_000n, '12.3'],
    ['2.0', 2_000_000_000_000_000_000n, '2'],
    ['007.50', 7_500_000_000_000_000_000n, '7.5'],
  ])('%s ↔ %s wei (canônico %s)', (input, wei, canonical) => {
    expect(toWei(eth(input))).toBe(wei);
    expect(fromWei(wei)).toBe(canonical);
  });

  it('fromWei rejeita negativos', () => {
    expect(() => fromWei(-1n)).toThrow(NegativeAmountError);
  });

  it('normalizeEth remove zeros redundantes', () => {
    expect(normalizeEth(eth('0012.3400'))).toBe('12.34');
  });
});

describe('aritmética exata', () => {
  it('0.1 + 0.2 = 0.3 (o caso que quebra com number)', () => {
    expect(add(eth('0.1'), eth('0.2'))).toBe('0.3');
    expect(0.1 + 0.2).not.toBe(0.3);
  });

  it('sum soma qualquer quantidade de valores', () => {
    expect(sum([eth('2.38'), eth('24.45')])).toBe('26.83');
    expect(sum([])).toBe('0');
  });

  it('sub calcula a diferença e nunca fica negativo em silêncio', () => {
    expect(sub(eth('26.846'), eth('0.016'))).toBe('26.83');
    expect(sub(eth('1'), eth('1'))).toBe('0');
    expect(() => sub(eth('0.1'), eth('0.2'))).toThrow(NegativeAmountError);
  });

  it('mul multiplica por quantidade inteira', () => {
    expect(mul(eth('1.19'), 3)).toBe('3.57');
    expect(mul(eth('1.19'), 0)).toBe('0');
  });

  it.each([1.5, -1, Number.MAX_SAFE_INTEGER + 1, Number.NaN])(
    'mul rejeita quantidade %s',
    (qty) => {
      expect(() => mul(eth('1'), qty)).toThrow(RangeError);
    },
  );

  it('percentOf usa basis points e arredonda para baixo em wei', () => {
    expect(percentOf(eth('26.83'), 1000)).toBe('2.683');
    expect(percentOf(eth('0.000000000000000009'), 1000)).toBe('0');
    expect(percentOf(eth('1'), 10_000)).toBe('1');
  });

  it.each([-1, 10_001, 1.5])('percentOf rejeita %s bps', (bps) => {
    expect(() => percentOf(eth('1'), bps)).toThrow(RangeError);
  });

  it('compare ignora a escala ("1.5" == "1.50")', () => {
    expect(compare(eth('1.5'), eth('1.50'))).toBe(0);
    expect(compare(eth('1.19'), eth('1.31'))).toBe(-1);
    expect(compare(eth('2'), eth('1.999999999999999999'))).toBe(1);
  });

  it('isZero, minEth e ZERO_ETH', () => {
    expect(isZero(ZERO_ETH)).toBe(true);
    expect(isZero(eth('0.000'))).toBe(true);
    expect(isZero(eth('0.001'))).toBe(false);
    expect(minEth(eth('2'), eth('1.5'))).toBe('1.5');
    expect(minEth(eth('1'), eth('1.0'))).toBe('1');
  });

  it('propriedade: sub(add(a, b), b) === a para 1.000 pares (semente fixa)', () => {
    let seed = 42;
    const nextWei = () => {
      // mulberry32: determinístico entre execuções.
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      const r = (t ^ (t >>> 14)) >>> 0;
      return BigInt(r) * 1_000_000_007n * BigInt((r % 997) + 1);
    };
    for (let i = 0; i < 1000; i += 1) {
      const a = fromWei(nextWei());
      const b = fromWei(nextWei());
      expect(sub(add(a, b), b)).toBe(a);
    }
  });
});

describe('validação', () => {
  it.each(['1,19', '-1', '1e3', '', ' 1', '1.', '.5', '1.0000000000000000001', 'abc'])(
    'rejeita %j',
    (value) => {
      expect(isEthString(value)).toBe(false);
      expect(EthStringSchema.safeParse(value).success).toBe(false);
      expect(() => eth(value)).toThrow(InvalidEthError);
    },
  );

  it.each(['0', '1', '1.19', '26.846', '0.000000000000000001'])('aceita %j', (value) => {
    expect(EthStringSchema.parse(value)).toBe(value);
  });

  it('rejeita tipos que não são string', () => {
    expect(isEthString(1.19)).toBe(false);
    expect(EthStringSchema.safeParse(1.19).success).toBe(false);
  });
});

describe('parseEthInput (texto digitado)', () => {
  it.each([
    ['0,02', '0.02'],
    ['12.30', '12.3'],
    [' 5 ', '5'],
  ])('%j → %s', (input, expected) => {
    expect(parseEthInput(input)).toBe(expected);
  });

  it.each(['', 'abc', '-1', '1,2,3'])('%j → null', (input) => {
    expect(parseEthInput(input)).toBeNull();
  });
});

describe('formatEth', () => {
  it('usa ponto e o sufixo ETH, como no Figma', () => {
    expect(formatEth(eth('26.846'))).toBe('26.846 ETH');
    expect(formatEth(eth('1.19'))).toBe('1.19 ETH');
    expect(formatEth(eth('12.30'))).toBe('12.3 ETH');
    expect(formatEth(eth('1234.5'))).toBe('1234.5 ETH');
  });

  it('exibe até 6 casas e trunca o excedente (nunca arredonda para cima)', () => {
    expect(formatEth(eth('0.0161234'))).toBe('0.016123 ETH');
    expect(formatEth(eth('0.9999999'))).toBe('0.999999 ETH');
    expect(isEthTruncated(eth('0.0161234'))).toBe(true);
    expect(isEthTruncated(eth('0.016'))).toBe(false);
    expect(formatEthFull(eth('0.0161234'))).toBe('0.0161234 ETH');
  });

  it('valores menores que a menor casa exibida não viram "0"', () => {
    expect(formatEth(eth('0.0000001'))).toBe('< 0.000001 ETH');
    expect(formatEth(eth('0.4'), { maxDecimals: 0 })).toBe('< 1 ETH');
  });

  it('minDecimals completa com zeros', () => {
    expect(formatEth(ZERO_ETH, { minDecimals: 2 })).toBe('0.00 ETH');
    expect(formatEth(eth('1.5'), { minDecimals: 3 })).toBe('1.500 ETH');
  });

  it('unit: false omite o sufixo', () => {
    expect(formatEth(eth('1.19'), { unit: false })).toBe('1.19');
    expect(formatEth(eth('0.0000001'), { unit: false })).toBe('< 0.000001');
  });

  it('não depende do locale do navegador', () => {
    expect(formatEth(eth('1234.5'))).not.toContain(',');
  });
});
