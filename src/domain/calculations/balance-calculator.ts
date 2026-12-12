import { DomainError } from '../errors';
import { assertNonNegativeAmount, assertPositiveAmount } from '../value-objects/money';

export interface PayerRecord {
  memberId: string;
  amountMinor: bigint;
}

export interface SplitRecord {
  memberId: string;
  amountMinor: bigint;
}

export interface ExpenseRecord {
  id: string;
  groupId: string;
  amountMinor: bigint;
  status: 'active' | 'deleted';
  payers: readonly PayerRecord[];
  splits: readonly SplitRecord[];
}

export interface SettlementRecord {
  id: string;
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amountMinor: bigint;
  status: 'active' | 'reversed';
}

export interface MemberBalanceInput {
  groupId: string;
  /** All members of the group, including inactive ones, in join order. */
  memberIds: readonly string[];
  expenses: readonly ExpenseRecord[];
  settlements: readonly SettlementRecord[];
}

/**
 * Net position per member: paid − owed + settlements sent − settlements received.
 * Positive means the member should receive money; negative means they owe.
 *
 * Only active expenses and active settlements count. Deleted or reversed records are ignored,
 * but still need no validation here: they are history only. Every active record is validated
 * against the group's members, and the result must sum to zero.
 *
 * The returned Map keeps `memberIds` order (join order), so later steps are deterministic.
 */
export function calculateMemberBalances(input: MemberBalanceInput): Map<string, bigint> {
  const members = new Set(input.memberIds);
  if (members.size !== input.memberIds.length) {
    throw new DomainError('INVALID_INPUT', 'Member list contains duplicate IDs');
  }

  const balances = new Map<string, bigint>(input.memberIds.map((id) => [id, 0n]));
  const credit = (memberId: string, delta: bigint) => {
    if (!members.has(memberId)) {
      throw new DomainError('MEMBER_NOT_IN_GROUP', `Member ${memberId} is not in this group`);
    }
    balances.set(memberId, (balances.get(memberId) ?? 0n) + delta);
  };

  for (const expense of input.expenses) {
    if (expense.status !== 'active') continue;
    assertGroup(expense.groupId, input.groupId, `expense ${expense.id}`);
    validateExpense(expense);

    for (const payer of expense.payers) {
      credit(payer.memberId, payer.amountMinor);
    }
    for (const split of expense.splits) {
      credit(split.memberId, -split.amountMinor);
    }
  }

  for (const settlement of input.settlements) {
    if (settlement.status !== 'active') continue;
    assertGroup(settlement.groupId, input.groupId, `settlement ${settlement.id}`);
    validateSettlement(settlement);

    credit(settlement.fromMemberId, settlement.amountMinor);
    credit(settlement.toMemberId, -settlement.amountMinor);
  }

  assertBalancesSumToZero(balances);
  return balances;
}

/** Throws if the balances do not sum to zero. A broken sum means corrupted data, never a rounding issue. */
export function assertBalancesSumToZero(balances: ReadonlyMap<string, bigint>): void {
  let sum = 0n;
  for (const value of balances.values()) sum += value;
  if (sum !== 0n) {
    throw new DomainError('BALANCE_INTEGRITY', `Member balances sum to ${sum}, expected 0`);
  }
}

function validateExpense(expense: ExpenseRecord): void {
  assertPositiveAmount(expense.amountMinor, `expense ${expense.id} amount`);

  if (expense.payers.length === 0) {
    throw new DomainError('INVALID_PAYERS', `Expense ${expense.id} has no payers`);
  }
  assertNoDuplicates(
    expense.payers.map((p) => p.memberId),
    `payers of expense ${expense.id}`,
  );
  for (const payer of expense.payers) {
    assertPositiveAmount(payer.amountMinor, 'payer contribution');
  }
  if (sum(expense.payers.map((p) => p.amountMinor)) !== expense.amountMinor) {
    throw new DomainError(
      'INVALID_PAYERS',
      `Payers of expense ${expense.id} do not sum to its amount`,
    );
  }

  if (expense.splits.length === 0) {
    throw new DomainError('INVALID_SPLIT', `Expense ${expense.id} has no participants`);
  }
  assertNoDuplicates(
    expense.splits.map((s) => s.memberId),
    `splits of expense ${expense.id}`,
  );
  for (const split of expense.splits) {
    assertNonNegativeAmount(split.amountMinor, 'split allocation');
  }
  if (sum(expense.splits.map((s) => s.amountMinor)) !== expense.amountMinor) {
    throw new DomainError(
      'INVALID_SPLIT',
      `Splits of expense ${expense.id} do not sum to its amount`,
    );
  }
}

function validateSettlement(settlement: SettlementRecord): void {
  assertPositiveAmount(settlement.amountMinor, `settlement ${settlement.id} amount`);
  if (settlement.fromMemberId === settlement.toMemberId) {
    throw new DomainError('INVALID_SETTLEMENT', `Settlement ${settlement.id} pays the same member`);
  }
}

function assertGroup(recordGroupId: string, expectedGroupId: string, label: string): void {
  if (recordGroupId !== expectedGroupId) {
    throw new DomainError('GROUP_MISMATCH', `${label} belongs to a different group`);
  }
}

function assertNoDuplicates(memberIds: readonly string[], label: string): void {
  if (new Set(memberIds).size !== memberIds.length) {
    throw new DomainError('INVALID_INPUT', `Duplicate member in ${label}`);
  }
}

function sum(values: readonly bigint[]): bigint {
  return values.reduce((total, value) => total + value, 0n);
}
