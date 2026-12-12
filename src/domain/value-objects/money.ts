import { DomainError } from '../errors';
import { getCurrency, type CurrencyCode } from './currency';

/**
 * Largest amount the app accepts for a single value, in minor units (10^15).
 * With 2-decimal currencies this is ten trillion units. Validated on every input.
 */
export const MAX_MINOR_UNITS = 1_000_000_000_000_000n;

const DECIMAL_PATTERN = /^\d+(\.\d+)?$/;

/** Ensures a value is an integer amount in (0, MAX]. Used for expense and settlement amounts. */
export function assertPositiveAmount(amountMinor: bigint, label = 'amount'): void {
  if (amountMinor <= 0n || amountMinor > MAX_MINOR_UNITS) {
    throw new DomainError(
      'INVALID_AMOUNT',
      `${label} must be greater than zero and at most ${MAX_MINOR_UNITS} minor units`,
    );
  }
}

/** Ensures a value is an integer allocation in [0, MAX]. Zero is allowed for allocations. */
export function assertNonNegativeAmount(amountMinor: bigint, label = 'amount'): void {
  if (amountMinor < 0n || amountMinor > MAX_MINOR_UNITS) {
    throw new DomainError(
      'INVALID_AMOUNT',
      `${label} must be zero or positive and at most ${MAX_MINOR_UNITS} minor units`,
    );
  }
}

/**
 * Parses a user-entered decimal string (e.g. "1250.5") into minor units for a currency.
 * Uses string arithmetic only, so no floating-point value is ever created.
 * Rejects signs, separators, exponent notation and more decimals than the currency allows.
 */
export function parseMoneyToMinor(input: string, currency: CurrencyCode): bigint {
  const { exponent } = getCurrency(currency);
  const text = input.trim();
  if (!DECIMAL_PATTERN.test(text)) {
    throw new DomainError('INVALID_DECIMAL', `"${input}" is not a plain decimal amount`);
  }
  const [whole = '', fraction = ''] = text.split('.');
  if (fraction.length > exponent) {
    throw new DomainError(
      'INVALID_DECIMAL',
      `${currency} allows at most ${exponent} decimal places, got ${fraction.length}`,
    );
  }
  const minor =
    BigInt(whole) * 10n ** BigInt(exponent) + BigInt(fraction.padEnd(exponent, '0') || '0');
  assertNonNegativeAmount(minor, 'amount');
  return minor;
}

/** Formats minor units as a plain decimal string with the currency's own precision, e.g. "10000.50". */
export function formatMinorAmount(amountMinor: bigint, currency: CurrencyCode): string {
  const { exponent } = getCurrency(currency);
  const negative = amountMinor < 0n;
  const digits = (negative ? -amountMinor : amountMinor).toString().padStart(exponent + 1, '0');
  const whole = digits.slice(0, digits.length - exponent);
  const fraction = digits.slice(digits.length - exponent);
  const body = exponent === 0 ? whole : `${whole}.${fraction}`;
  return negative ? `-${body}` : body;
}

/**
 * Parses a decimal string into an integer scaled by 10^scale, e.g. ("33.33", 2) -> 3333n.
 * Used for percentages (scale 2) without floating point.
 */
export function parseScaledDecimal(input: string, scale: number): bigint {
  const text = input.trim();
  if (!DECIMAL_PATTERN.test(text)) {
    throw new DomainError('INVALID_DECIMAL', `"${input}" is not a plain decimal number`);
  }
  const [whole = '', fraction = ''] = text.split('.');
  if (fraction.length > scale) {
    throw new DomainError('INVALID_DECIMAL', `At most ${scale} decimal places are allowed`);
  }
  return BigInt(whole) * 10n ** BigInt(scale) + BigInt(fraction.padEnd(scale, '0') || '0');
}
