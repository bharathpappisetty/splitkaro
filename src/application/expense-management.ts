import {
  DomainError,
  assertPositiveAmount,
  calculateSplit,
  formatMinorAmount,
  getCurrency,
  parseMoneyToMinor,
  type CurrencyCode,
  type SplitAllocation,
  type SplitMethod,
} from '@/domain';
import type {
  ExpenseDetail,
  ExpenseRow,
  GroupRecord,
  NewExpense,
  Repositories,
  UnitOfWork,
} from '@/repositories/interfaces';
import { newId, nowIso } from '@/utils/ids';
import { ApplicationError } from './errors';
import { validIsoDate } from './validation';

export const EXPENSE_LIMITS = { description: 120, notes: 500 } as const;

export interface PayerRowInput {
  memberId: string;
  /** Decimal amount in the group currency, e.g. "1250.50". */
  amount: string;
}

export interface ParticipantRowInput {
  memberId: string;
  /** Method-specific value: percent, exact amount or shares. Ignored for equal split. */
  value: string;
}

export interface ExpenseInput {
  description: string;
  amount: string;
  categoryId: string | null;
  expenseDate: string;
  notes: string | null;
  payers: PayerRowInput[];
  splitMethod: SplitMethod;
  /** Selected participants, in selection order. */
  participants: ParticipantRowInput[];
}

export type SplitPreview =
  | { ok: true; allocations: Array<{ memberId: string; amountMinor: bigint }>; totalMinor: bigint }
  | { ok: false; message: string };

/**
 * Live allocation preview for the form. Uses the same domain calculator as saving,
 * so what the user sees is what gets stored.
 */
export function previewSplit(
  amount: string,
  currencyCode: CurrencyCode,
  splitMethod: SplitMethod,
  participants: ParticipantRowInput[],
): SplitPreview {
  let totalMinor: bigint;
  try {
    totalMinor = parseMoneyToMinor(amount, currencyCode);
    assertPositiveAmount(totalMinor, 'amount');
  } catch (error) {
    return { ok: false, message: messageOf(error, 'Enter the expense amount') };
  }
  try {
    const allocations: SplitAllocation[] = calculateSplit(
      totalMinor,
      splitMethod,
      participants.map((p) => splitInput(p, splitMethod)),
      currencyCode,
    );
    return { ok: true, allocations, totalMinor };
  } catch (error) {
    return { ok: false, message: messageOf(error, 'Check the split details') };
  }
}

export async function listCategories(uow: UnitOfWork) {
  return uow.repositories.categories.listActive();
}

export async function listExpenseDetails(
  uow: UnitOfWork,
  groupId: string,
  options: { includeDeleted?: boolean } = {},
): Promise<ExpenseDetail[]> {
  const rows = await uow.repositories.expenses.listByGroup(groupId, options);
  const details: ExpenseDetail[] = [];
  for (const row of rows) {
    const detail = await uow.repositories.expenses.get(row.id);
    if (detail) details.push(detail);
  }
  return details;
}

export async function getExpenseDetail(uow: UnitOfWork, expenseId: string): Promise<ExpenseDetail> {
  return findExpense(uow.repositories, expenseId);
}

async function findExpense(repos: Repositories, expenseId: string): Promise<ExpenseDetail> {
  const detail = await repos.expenses.get(expenseId);
  if (!detail) throw new ApplicationError('NOT_FOUND', 'That expense no longer exists');
  return detail;
}

export async function createExpense(
  uow: UnitOfWork,
  groupId: string,
  input: ExpenseInput,
): Promise<ExpenseRow> {
  return uow.transaction(async (repos) => {
    const group = await requireGroup(repos, groupId);
    requireActive(group);
    const now = nowIso();
    const expense = await buildExpense(repos, group, input, {
      id: newId(),
      createdAt: now,
      updatedAt: now,
    });
    await repos.expenses.insert(expense);
    await logExpense(
      repos,
      groupId,
      'expense.created',
      expense.id,
      `Added expense "${expense.description}"`,
    );
    const detail = await repos.expenses.get(expense.id);
    if (!detail) throw new ApplicationError('NOT_FOUND', 'The expense could not be saved');
    return detail.expense;
  });
}

/** Replaces the expense and all its payer and split rows atomically. Deleted expenses must be restored first. */
export async function updateExpense(
  uow: UnitOfWork,
  expenseId: string,
  input: ExpenseInput,
): Promise<ExpenseRow> {
  return uow.transaction(async (repos) => {
    const existing = await findExpense(repos, expenseId);
    const group = await requireGroup(repos, existing.expense.groupId);
    requireActive(group);
    if (existing.expense.status !== 'active') {
      throw new ApplicationError('VALIDATION', 'Restore this expense before editing it');
    }
    const expense = await buildExpense(repos, group, input, {
      id: expenseId,
      createdAt: existing.expense.createdAt,
      updatedAt: nowIso(),
    });
    await repos.expenses.replace(expense);
    await logExpense(
      repos,
      group.id,
      'expense.updated',
      expenseId,
      `Updated expense "${expense.description}"`,
    );
    const detail = await repos.expenses.get(expenseId);
    if (!detail) throw new ApplicationError('NOT_FOUND', 'The expense could not be saved');
    return detail.expense;
  });
}

/** Soft delete: the expense stops affecting balances but stays in history and can be restored. */
export async function softDeleteExpense(uow: UnitOfWork, expenseId: string): Promise<void> {
  await uow.transaction(async (repos) => {
    const existing = await findExpense(repos, expenseId);
    const group = await requireGroup(repos, existing.expense.groupId);
    requireActive(group);
    if (existing.expense.status === 'deleted') return;
    await repos.expenses.softDelete(expenseId, nowIso());
    await logExpense(
      repos,
      group.id,
      'expense.deleted',
      expenseId,
      `Deleted expense "${existing.expense.description}"`,
    );
  });
}

export async function restoreExpense(uow: UnitOfWork, expenseId: string): Promise<void> {
  await uow.transaction(async (repos) => {
    const existing = await findExpense(repos, expenseId);
    const group = await requireGroup(repos, existing.expense.groupId);
    requireActive(group);
    if (existing.expense.status === 'active') return;
    await repos.expenses.restore(expenseId, nowIso());
    await logExpense(
      repos,
      group.id,
      'expense.restored',
      expenseId,
      `Restored expense "${existing.expense.description}"`,
    );
  });
}

/** Validates the form input against the group and builds the rows to store. */
async function buildExpense(
  repos: Repositories,
  group: GroupRecord,
  input: ExpenseInput,
  ids: { id: string; createdAt: string; updatedAt: string },
): Promise<NewExpense> {
  const currency = getCurrency(group.currencyCode).code;
  const errors: Record<string, string> = {};

  const description = input.description.trim();
  if (description === '') errors.description = 'Enter a description';
  else if (description.length > EXPENSE_LIMITS.description) {
    errors.description = `Keep the description under ${EXPENSE_LIMITS.description} characters`;
  }

  const notes = input.notes?.trim() ? input.notes.trim() : null;
  if (notes && notes.length > EXPENSE_LIMITS.notes) {
    errors.notes = `Keep the notes under ${EXPENSE_LIMITS.notes} characters`;
  }

  if (!validIsoDate(input.expenseDate)) errors.expenseDate = 'Enter a valid date';

  if (input.categoryId) {
    const categories = await repos.categories.listActive();
    if (!categories.some((c) => c.id === input.categoryId)) errors.categoryId = 'Choose a category';
  }

  let amountMinor = 0n;
  try {
    amountMinor = parseMoneyToMinor(input.amount, currency);
    assertPositiveAmount(amountMinor, 'amount');
  } catch (error) {
    errors.amount = messageOf(error, 'Enter an amount greater than zero');
  }

  const members = await repos.members.listByGroup(group.id);
  const activeIds = new Set(members.filter((m) => m.status === 'active').map((m) => m.id));

  // Payers.
  const payers: Array<{ id: string; memberId: string; amountMinor: bigint }> = [];
  if (input.payers.length === 0) errors.payers = 'Add at least one payer';
  const payerIds = input.payers.map((p) => p.memberId);
  if (new Set(payerIds).size !== payerIds.length)
    errors.payers = 'Each person can appear once as a payer';
  for (const payer of input.payers) {
    if (!activeIds.has(payer.memberId)) {
      errors.payers = 'Payers must be active members of this group';
      continue;
    }
    try {
      const minor = parseMoneyToMinor(payer.amount, currency);
      assertPositiveAmount(minor, 'payment');
      payers.push({ id: newId(), memberId: payer.memberId, amountMinor: minor });
    } catch (error) {
      errors.payers = messageOf(error, 'Each payment must be greater than zero');
    }
  }
  if (!errors.payers && amountMinor > 0n) {
    const paid = payers.reduce((sum, p) => sum + p.amountMinor, 0n);
    if (paid !== amountMinor) {
      errors.payers = `Payments total ${formatted(paid, currency)} but the expense is ${formatted(amountMinor, currency)}`;
    }
  }

  // Participants and split.
  let splits: Array<{
    id: string;
    memberId: string;
    amountMinor: bigint;
    inputValue: string | null;
  }> = [];
  if (input.participants.length === 0) errors.participants = 'Choose at least one participant';
  const participantIds = input.participants.map((p) => p.memberId);
  if (new Set(participantIds).size !== participantIds.length) {
    errors.participants = 'Each person can appear once as a participant';
  }
  if (input.participants.some((p) => !activeIds.has(p.memberId))) {
    errors.participants = 'Participants must be active members of this group';
  }
  if (!errors.amount && !errors.participants) {
    const preview = previewSplit(input.amount, currency, input.splitMethod, input.participants);
    if (!preview.ok) {
      errors.split = preview.message;
    } else {
      splits = preview.allocations.map((allocation) => {
        const participant = input.participants.find((p) => p.memberId === allocation.memberId);
        return {
          id: newId(),
          memberId: allocation.memberId,
          amountMinor: allocation.amountMinor,
          inputValue: input.splitMethod === 'equal' ? null : (participant?.value.trim() ?? null),
        };
      });
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new ApplicationError('VALIDATION', 'Check the highlighted fields', errors);
  }

  return {
    id: ids.id,
    groupId: group.id,
    categoryId: input.categoryId,
    description,
    amountMinor,
    splitMethod: input.splitMethod,
    expenseDate: input.expenseDate,
    notes,
    payers,
    splits,
    createdAt: ids.createdAt,
    updatedAt: ids.updatedAt,
  };
}

function splitInput(participant: ParticipantRowInput, method: SplitMethod) {
  return method === 'equal'
    ? { memberId: participant.memberId }
    : { memberId: participant.memberId, inputValue: participant.value.trim() };
}

function formatted(minor: bigint, currency: CurrencyCode): string {
  return `${currency} ${formatMinorAmount(minor, currency)}`;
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

async function logExpense(
  repos: Repositories,
  groupId: string,
  eventType: string,
  expenseId: string,
  summary: string,
): Promise<void> {
  await repos.activity.append({
    id: newId(),
    groupId,
    eventType,
    entityType: 'expense',
    entityId: expenseId,
    summary,
    metadataJson: null,
    createdAt: nowIso(),
  });
}
