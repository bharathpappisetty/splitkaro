import { DomainError } from '../errors';
import { getCurrency, type CurrencyCode } from '../value-objects/currency';
import {
  assertNonNegativeAmount,
  assertPositiveAmount,
  parseMoneyToMinor,
  parseScaledDecimal,
} from '../value-objects/money';
import { distributeByWeights } from './allocate';

export type SplitMethod = 'equal' | 'percentage' | 'exact' | 'shares';

export interface SplitParticipantInput {
  memberId: string;
  /**
   * Method-specific input, as entered by the user:
   * - percentage: decimal percent with at most 2 places, e.g. "33.33"
   * - exact: decimal money amount in the expense currency, e.g. "120.50"
   * - shares: positive whole number of shares, e.g. "2"
   * - equal: not used
   */
  inputValue?: string;
}

export interface SplitAllocation {
  memberId: string;
  amountMinor: bigint;
}

/** Percentages are stored with two decimal places: 100.00% = 10000. */
const PERCENT_SCALE = 2;
const FULL_PERCENT = 10n ** BigInt(PERCENT_SCALE) * 100n;

/**
 * Calculates per-participant allocations for an expense total.
 *
 * Returns allocations in selection order, excluding zero allocations, and always sums to
 * `totalMinor` exactly. Throws a DomainError for invalid input rather than adjusting it.
 */
export function calculateSplit(
  totalMinor: bigint,
  method: SplitMethod,
  participants: readonly SplitParticipantInput[],
  currency: CurrencyCode,
): SplitAllocation[] {
  assertPositiveAmount(totalMinor, 'expense amount');
  getCurrency(currency);

  if (participants.length === 0) {
    throw new DomainError('INVALID_SPLIT', 'At least one participant is required');
  }
  const seen = new Set<string>();
  for (const participant of participants) {
    if (seen.has(participant.memberId)) {
      throw new DomainError(
        'INVALID_SPLIT',
        `Member ${participant.memberId} appears more than once`,
      );
    }
    seen.add(participant.memberId);
  }

  const amounts = calculateAmounts(totalMinor, method, participants, currency);

  const allocations = participants
    .map((participant, index) => ({ memberId: participant.memberId, amountMinor: amounts[index]! }))
    .filter((allocation) => allocation.amountMinor > 0n);

  const total = allocations.reduce((sum, allocation) => sum + allocation.amountMinor, 0n);
  if (total !== totalMinor) {
    throw new DomainError('INVALID_SPLIT', 'Allocations do not sum to the expense total');
  }
  return allocations;
}

function calculateAmounts(
  totalMinor: bigint,
  method: SplitMethod,
  participants: readonly SplitParticipantInput[],
  currency: CurrencyCode,
): bigint[] {
  switch (method) {
    case 'equal':
      return distributeByWeights(
        totalMinor,
        participants.map(() => 1n),
      );

    case 'shares': {
      const shares = participants.map((participant) => {
        const value = requireInput(participant);
        if (!/^\d+$/.test(value)) {
          throw new DomainError('INVALID_SPLIT', `Shares must be whole numbers, got "${value}"`);
        }
        const share = BigInt(value);
        if (share <= 0n) {
          throw new DomainError('INVALID_SPLIT', 'Shares must be greater than zero');
        }
        return share;
      });
      return distributeByWeights(totalMinor, shares);
    }

    case 'percentage': {
      const percents = participants.map((participant) => {
        const percent = parseScaledDecimal(requireInput(participant), PERCENT_SCALE);
        if (percent < 0n) {
          throw new DomainError('INVALID_SPLIT', 'Percentages cannot be negative');
        }
        return percent;
      });
      const sum = percents.reduce((total, percent) => total + percent, 0n);
      if (sum !== FULL_PERCENT) {
        throw new DomainError('INVALID_SPLIT', 'Percentages must total exactly 100.00');
      }
      return distributeByWeights(totalMinor, percents);
    }

    case 'exact': {
      const amounts = participants.map((participant) => {
        const amount = parseMoneyToMinor(requireInput(participant), currency);
        assertNonNegativeAmount(amount, `Amount for ${participant.memberId}`);
        return amount;
      });
      const sum = amounts.reduce((total, amount) => total + amount, 0n);
      if (sum !== totalMinor) {
        throw new DomainError('INVALID_SPLIT', 'Exact amounts must total the expense amount');
      }
      return amounts;
    }

    default:
      throw new DomainError('INVALID_SPLIT', `Unknown split method: ${String(method)}`);
  }
}

function requireInput(participant: SplitParticipantInput): string {
  if (participant.inputValue === undefined || participant.inputValue.trim() === '') {
    throw new DomainError(
      'INVALID_SPLIT',
      `Missing split value for member ${participant.memberId}`,
    );
  }
  return participant.inputValue.trim();
}
