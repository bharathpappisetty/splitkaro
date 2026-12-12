import { DatabaseError } from '@/database/database-error';

/** Largest value that can cross the JS bridge without losing precision. */
const SAFE_MAX = BigInt(Number.MAX_SAFE_INTEGER);

/** Converts a domain minor-unit amount to a SQLite INTEGER parameter. */
export function toDbAmount(amountMinor: bigint): number {
  if (amountMinor < 0n || amountMinor > SAFE_MAX) {
    throw new DatabaseError(
      'INTEGER_OUT_OF_RANGE',
      `Amount ${amountMinor} is outside the storable range`,
    );
  }
  return Number(amountMinor);
}

/** Converts a SQLite INTEGER column back to a domain minor-unit amount. */
export function fromDbAmount(value: unknown): bigint {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) {
    throw new DatabaseError(
      'INTEGER_OUT_OF_RANGE',
      `Stored amount ${String(value)} is not a safe integer`,
    );
  }
  return BigInt(number);
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}

export function nullable<T>(value: T | null | undefined): T | null {
  return value ?? null;
}
