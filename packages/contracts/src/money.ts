/**
 * Money is always an integer number of minor units. Never use floats.
 * Scales follow ISO 4217 for fiat and the token decimals for stablecoins.
 */
export const CURRENCY_SCALE = {
  EUR: 2,
  USD: 2,
  CAD: 2,
  MXN: 2,
  CLP: 0,
  UZS: 2,
  KGS: 2,
  AZN: 2,
  NGN: 2,
  USDT: 6,
  USDC: 6,
} as const;

export type Currency = keyof typeof CURRENCY_SCALE;

export const STABLECOINS: readonly Currency[] = ['USDT', 'USDC'];

export interface Money {
  currency: Currency;
  /** Signed integer in minor units, as a string-safe bigint-compatible number. */
  amount: number;
}

export function isCrypto(c: Currency): boolean {
  return STABLECOINS.includes(c);
}

/** Converts a decimal string ("12.34") to minor units without float math. */
export function toMinor(decimal: string, currency: Currency): number {
  const scale = CURRENCY_SCALE[currency];
  const m = /^(-)?(\d+)(?:\.(\d+))?$/.exec(decimal.trim());
  if (!m) throw new Error(`invalid amount: ${decimal}`);
  const [, sign, int, frac = ''] = m;
  if (frac.length > scale) throw new Error(`too many decimals for ${currency}: ${decimal}`);
  const v = Number(int + frac.padEnd(scale, '0'));
  if (!Number.isSafeInteger(v)) throw new Error(`amount out of range: ${decimal}`);
  return sign ? -v : v;
}

export function formatMinor(amount: number, currency: Currency): string {
  const scale = CURRENCY_SCALE[currency];
  const neg = amount < 0;
  const s = Math.abs(amount).toString().padStart(scale + 1, '0');
  const out = scale === 0 ? s : `${s.slice(0, -scale)}.${s.slice(-scale)}`;
  return neg ? `-${out}` : out;
}
