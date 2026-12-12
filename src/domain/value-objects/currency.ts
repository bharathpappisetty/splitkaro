import { DomainError } from '../errors';

/**
 * Minor-unit exponents (digits after the decimal point) for ISO 4217 currencies.
 * This is a curated subset of the ISO 4217 table. Add a code here before a group can use it.
 */
const MINOR_UNIT_EXPONENTS = {
  AED: 2,
  AUD: 2,
  BHD: 3,
  CAD: 2,
  CHF: 2,
  CLP: 0,
  CNY: 2,
  CZK: 2,
  DKK: 2,
  EUR: 2,
  GBP: 2,
  HKD: 2,
  HUF: 2,
  IDR: 2,
  ILS: 2,
  INR: 2,
  IQD: 3,
  ISK: 0,
  JOD: 3,
  JPY: 0,
  KES: 2,
  KRW: 0,
  KWD: 3,
  LKR: 2,
  MXN: 2,
  MYR: 2,
  NOK: 2,
  NPR: 2,
  NZD: 2,
  OMR: 3,
  PHP: 2,
  PKR: 2,
  PLN: 2,
  QAR: 2,
  RON: 2,
  SAR: 2,
  SEK: 2,
  SGD: 2,
  THB: 2,
  TND: 3,
  TRY: 2,
  TWD: 2,
  USD: 2,
  VND: 0,
  ZAR: 2,
} as const;

export type CurrencyCode = keyof typeof MINOR_UNIT_EXPONENTS;

export interface CurrencyInfo {
  readonly code: CurrencyCode;
  /** Number of decimal places in the minor unit (INR 2, JPY 0, KWD 3). */
  readonly exponent: number;
}

export function isSupportedCurrency(code: string): code is CurrencyCode {
  return Object.prototype.hasOwnProperty.call(MINOR_UNIT_EXPONENTS, code);
}

export function getCurrency(code: string): CurrencyInfo {
  if (!isSupportedCurrency(code)) {
    throw new DomainError('UNKNOWN_CURRENCY', `Unsupported currency code: ${code}`);
  }
  return { code, exponent: MINOR_UNIT_EXPONENTS[code] };
}

export const SUPPORTED_CURRENCY_CODES = Object.keys(MINOR_UNIT_EXPONENTS) as CurrencyCode[];
