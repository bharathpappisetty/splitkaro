import { assertBalancesSumToZero } from './balance-calculator';

export interface SettlementSuggestion {
  fromMemberId: string;
  toMemberId: string;
  amountMinor: bigint;
}

/**
 * Suggests debtor-to-creditor transfers that clear the given balances.
 *
 * Greedy method (acceptable for V1, see the PRD section 4.7): repeatedly take the largest
 * remaining debt and the largest remaining credit, transfer the smaller of the two, and
 * reduce both. Ties go to the member who joined earlier (Map insertion order).
 *
 * Suggestions are recommendations only; nothing is recorded as paid until a settlement is saved.
 * Throws BALANCE_INTEGRITY if the balances do not sum to zero.
 */
export function suggestSettlements(balances: ReadonlyMap<string, bigint>): SettlementSuggestion[] {
  assertBalancesSumToZero(balances);

  const debtors: Array<{ memberId: string; owed: bigint }> = [];
  const creditors: Array<{ memberId: string; due: bigint }> = [];
  for (const [memberId, balance] of balances) {
    if (balance < 0n) debtors.push({ memberId, owed: -balance });
    else if (balance > 0n) creditors.push({ memberId, due: balance });
  }

  const suggestions: SettlementSuggestion[] = [];
  while (debtors.length > 0 && creditors.length > 0) {
    const debtor = largestFirst(debtors, (d) => d.owed);
    const creditor = largestFirst(creditors, (c) => c.due);
    const amount = debtor.owed < creditor.due ? debtor.owed : creditor.due;

    suggestions.push({
      fromMemberId: debtor.memberId,
      toMemberId: creditor.memberId,
      amountMinor: amount,
    });

    debtor.owed -= amount;
    creditor.due -= amount;
    if (debtor.owed === 0n) debtors.splice(debtors.indexOf(debtor), 1);
    if (creditor.due === 0n) creditors.splice(creditors.indexOf(creditor), 1);
  }

  return suggestions;
}

/** Returns the entry with the largest amount; on a tie, the earliest entry (join order). */
function largestFirst<T>(entries: readonly T[], amountOf: (entry: T) => bigint): T {
  let best = entries[0] as T;
  for (const entry of entries) {
    if (amountOf(entry) > amountOf(best)) best = entry;
  }
  return best;
}
