import {
  assertPositiveAmount,
  calculateMemberBalances,
  DomainError,
  formatMinorAmount,
  getCurrency,
  parseMoneyToMinor,
  suggestSettlements,
  type SettlementSuggestion,
} from '@/domain';
import type {
  GroupRecord,
  MemberRow,
  PaymentMethod,
  Repositories,
  SettlementRow,
  UnitOfWork,
} from '@/repositories/interfaces';
import { newId, nowIso } from '@/utils/ids';
import { ApplicationError } from './errors';
import { validIsoDate } from './validation';

export const PAYMENT_METHODS: readonly PaymentMethod[] = ['cash', 'bank', 'upi', 'other'];

export const SETTLEMENT_LIMITS = { notes: 500, reason: 200 } as const;

export interface MemberBalance {
  member: MemberRow;
  /** Positive: should receive money. Negative: owes money. Zero: settled. */
  balanceMinor: bigint;
}

export interface GroupBalances {
  group: GroupRecord;
  /** All members, including inactive ones, in join order. */
  balances: MemberBalance[];
  /** Recommendations only. Nothing is paid until a settlement is recorded. */
  suggestions: SettlementSuggestion[];
}

export interface SettlementInput {
  fromMemberId: string;
  toMemberId: string;
  /** User-entered decimal amount in the group currency, e.g. "250.50". */
  amount: string;
  settlementDate: string;
  paymentMethod: PaymentMethod;
  notes?: string | null;
}

/** Derives balances and suggestions from active expenses and active settlements. Nothing is cached. */
export async function getGroupBalances(uow: UnitOfWork, groupId: string): Promise<GroupBalances> {
  const repos = uow.repositories;
  const group = await requireGroup(repos, groupId);
  const members = await repos.members.listByGroup(groupId);
  const source = await repos.expenses.balanceSource(groupId);
  const balances = calculateMemberBalances({
    groupId,
    memberIds: members.map((m) => m.id),
    expenses: source.expenses,
    settlements: source.settlements,
  });
  return {
    group,
    balances: members.map((member) => ({
      member,
      balanceMinor: balances.get(member.id) ?? 0n,
    })),
    suggestions: suggestSettlements(balances),
  };
}

/** Full settlement history, newest first. Reversed settlements stay visible. */
export async function listSettlements(uow: UnitOfWork, groupId: string): Promise<SettlementRow[]> {
  await requireGroup(uow.repositories, groupId);
  return uow.repositories.settlements.listByGroup(groupId);
}

/** Records an actual payment. Partial payments are allowed. Sender and receiver must differ. */
export async function recordSettlement(
  uow: UnitOfWork,
  groupId: string,
  input: SettlementInput,
): Promise<SettlementRow> {
  return uow.transaction(async (repos) => {
    const group = await requireGroup(repos, groupId);
    requireActive(group);
    const currency = getCurrency(group.currencyCode).code;
    const errors: Record<string, string> = {};

    let amountMinor = 0n;
    try {
      amountMinor = parseMoneyToMinor(input.amount, currency);
      assertPositiveAmount(amountMinor, 'amount');
    } catch (error) {
      errors.amount = messageOf(error, 'Enter an amount greater than zero');
    }

    if (!validIsoDate(input.settlementDate)) errors.settlementDate = 'Enter a valid date';
    if (!PAYMENT_METHODS.includes(input.paymentMethod)) {
      errors.paymentMethod = 'Choose a payment method';
    }

    const notes = input.notes?.trim() ? input.notes.trim() : null;
    if (notes && notes.length > SETTLEMENT_LIMITS.notes) {
      errors.notes = `Keep the notes under ${SETTLEMENT_LIMITS.notes} characters`;
    }

    const members = await repos.members.listByGroup(groupId);
    const from = members.find((m) => m.id === input.fromMemberId);
    const to = members.find((m) => m.id === input.toMemberId);
    if (!from) errors.fromMemberId = 'Choose who is paying';
    else if (from.status !== 'active') errors.fromMemberId = 'Choose an active member';
    if (!to) errors.toMemberId = 'Choose who is receiving';
    else if (to.status !== 'active') errors.toMemberId = 'Choose an active member';
    if (from && to && from.id === to.id)
      errors.toMemberId = 'Sender and receiver must be different';

    if (!from || !to || Object.keys(errors).length > 0) {
      throw new ApplicationError('VALIDATION', 'Check the highlighted fields', errors);
    }

    const now = nowIso();
    const row: SettlementRow = {
      id: newId(),
      groupId,
      fromMemberId: from.id,
      toMemberId: to.id,
      amountMinor,
      settlementDate: input.settlementDate,
      paymentMethod: input.paymentMethod,
      notes,
      status: 'active',
      createdAt: now,
      updatedAt: now,
      reversedAt: null,
      reversalReason: null,
    };
    await repos.settlements.insert(row);
    await logActivity(
      repos,
      groupId,
      'settlement.recorded',
      'settlement',
      row.id,
      `${from.name} paid ${to.name} ${formatMinorAmount(amountMinor, currency)}`,
    );
    return row;
  });
}

/** Reversal keeps the record for audit history and removes it from balances. A reason is required. */
export async function reverseSettlement(
  uow: UnitOfWork,
  settlementId: string,
  reason: string,
): Promise<void> {
  const trimmed = reason.trim();
  const errors: Record<string, string> = {};
  if (trimmed === '') errors.reason = 'Enter a reason';
  else if (trimmed.length > SETTLEMENT_LIMITS.reason) {
    errors.reason = `Keep the reason under ${SETTLEMENT_LIMITS.reason} characters`;
  }
  if (Object.keys(errors).length > 0) {
    throw new ApplicationError('VALIDATION', 'Check the highlighted fields', errors);
  }

  await uow.transaction(async (repos) => {
    const existing = await repos.settlements.get(settlementId);
    if (!existing) throw new ApplicationError('NOT_FOUND', 'That settlement no longer exists');
    const group = await requireGroup(repos, existing.groupId);
    requireActive(group);
    if (existing.status !== 'active') {
      throw new ApplicationError('VALIDATION', 'This settlement is already reversed');
    }
    await repos.settlements.reverse(settlementId, trimmed, nowIso());
    await logActivity(
      repos,
      existing.groupId,
      'settlement.reversed',
      'settlement',
      settlementId,
      `Reversed payment from ${await memberName(repos, existing.fromMemberId)} to ${await memberName(repos, existing.toMemberId)}: ${trimmed}`,
    );
  });
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof DomainError ? error.message : fallback;
}

async function requireGroup(repos: Repositories, groupId: string): Promise<GroupRecord> {
  const group = await repos.groups.get(groupId);
  if (!group) throw new ApplicationError('NOT_FOUND', 'That group no longer exists');
  return group;
}

function requireActive(group: GroupRecord): void {
  if (group.status === 'archived') {
    throw new ApplicationError('ARCHIVED', 'This group is archived. Unarchive it to make changes.');
  }
}

async function memberName(repos: Repositories, memberId: string): Promise<string> {
  return (await repos.members.get(memberId))?.name ?? 'Former member';
}

async function logActivity(
  repos: Repositories,
  groupId: string,
  eventType: string,
  entityType: string,
  entityId: string,
  summary: string,
): Promise<void> {
  await repos.activity.append({
    id: newId(),
    groupId,
    eventType,
    entityType,
    entityId,
    summary,
    metadataJson: null,
    createdAt: nowIso(),
  });
}
