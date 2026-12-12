import type { GroupRecord, UnitOfWork } from '@/repositories/interfaces';
import { ApplicationError } from './errors';
import { getGroupBalances } from './settlement-management';

export interface MonthTotal {
  /** 'YYYY-MM' */
  month: string;
  totalMinor: bigint;
}

export interface CategoryTotal {
  name: string;
  totalMinor: bigint;
  /** Share of total spending, 0–100, for display only. */
  percent: number;
}

export interface MemberReport {
  memberId: string;
  name: string;
  /** Total the member paid into active expenses. */
  paidMinor: bigint;
  /** Total of the member's split shares across active expenses. */
  shareMinor: bigint;
  /** Net position after recorded payments (same as the Balances screen). */
  balanceMinor: bigint;
}

export interface GroupReport {
  group: GroupRecord;
  expenseCount: number;
  deletedExpenseCount: number;
  totalSpendMinor: bigint;
  spendByMonth: MonthTotal[];
  spendByCategory: CategoryTotal[];
  members: MemberReport[];
  settlementsByMonth: Array<MonthTotal & { count: number }>;
  reversedSettlementCount: number;
}

/**
 * Reports are computed from active expenses and active settlements only. Deleted and reversed
 * records are counted separately, never added to totals. Figures are in the group's currency.
 */
export async function getGroupReport(uow: UnitOfWork, groupId: string): Promise<GroupReport> {
  const repos = uow.repositories;
  const group = await repos.groups.get(groupId);
  if (!group) throw new ApplicationError('NOT_FOUND', 'That group no longer exists');

  const [activeRows, allRows, source, categories, members, settlements, balances] =
    await Promise.all([
      repos.expenses.listByGroup(groupId),
      repos.expenses.listByGroup(groupId, { includeDeleted: true }),
      repos.expenses.balanceSource(groupId),
      repos.categories.listActive(),
      repos.members.listByGroup(groupId),
      repos.settlements.listByGroup(groupId),
      getGroupBalances(uow, groupId),
    ]);

  const expensesById = new Map(source.expenses.map((e) => [e.id, e]));
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
  const memberNames = new Map(members.map((m) => [m.id, m.name]));
  const paid = new Map<string, bigint>();
  const share = new Map<string, bigint>();
  const monthTotals = new Map<string, bigint>();
  const categoryTotals = new Map<string, bigint>();
  let total = 0n;

  for (const row of activeRows) {
    const record = expensesById.get(row.id);
    if (!record) continue;
    total += row.amountMinor;
    addTo(monthTotals, row.expenseDate.slice(0, 7), row.amountMinor);
    const categoryName = row.categoryId
      ? (categoryNames.get(row.categoryId) ?? 'Other')
      : 'Uncategorised';
    addTo(categoryTotals, categoryName, row.amountMinor);
    for (const payer of record.payers) addTo(paid, payer.memberId, payer.amountMinor);
    for (const split of record.splits) addTo(share, split.memberId, split.amountMinor);
  }

  const settlementMonths = new Map<string, { totalMinor: bigint; count: number }>();
  let reversed = 0;
  for (const settlement of settlements) {
    if (settlement.status === 'reversed') {
      reversed += 1;
      continue;
    }
    const month = settlement.settlementDate.slice(0, 7);
    const entry = settlementMonths.get(month) ?? { totalMinor: 0n, count: 0 };
    settlementMonths.set(month, {
      totalMinor: entry.totalMinor + settlement.amountMinor,
      count: entry.count + 1,
    });
  }

  return {
    group,
    expenseCount: activeRows.length,
    deletedExpenseCount: allRows.length - activeRows.length,
    totalSpendMinor: total,
    spendByMonth: [...monthTotals.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, totalMinor]) => ({ month, totalMinor })),
    spendByCategory: [...categoryTotals.entries()]
      .sort(([, a], [, b]) => (a > b ? -1 : a < b ? 1 : 0))
      .map(([name, totalMinor]) => ({
        name,
        totalMinor,
        percent: total === 0n ? 0 : Number((totalMinor * 10000n) / total) / 100,
      })),
    members: balances.balances.map((b) => ({
      memberId: b.member.id,
      name: memberNames.get(b.member.id) ?? b.member.name,
      paidMinor: paid.get(b.member.id) ?? 0n,
      shareMinor: share.get(b.member.id) ?? 0n,
      balanceMinor: b.balanceMinor,
    })),
    settlementsByMonth: [...settlementMonths.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, entry]) => ({ month, ...entry })),
    reversedSettlementCount: reversed,
  };
}

function addTo(map: Map<string, bigint>, key: string, value: bigint): void {
  map.set(key, (map.get(key) ?? 0n) + value);
}
