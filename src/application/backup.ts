import { calculateMemberBalances } from '@/domain';
import type {
  ActivityRow,
  ExpenseDetail,
  GroupRecord,
  MemberRow,
  PaymentMethod,
  Repositories,
  SettlementRow,
  UnitOfWork,
} from '@/repositories/interfaces';
import { newId, nowIso } from '@/utils/ids';
import { ApplicationError } from './errors';
import { getGroupBalances } from './settlement-management';

export const BACKUP_FORMAT = 'splitkaro-backup';
export const BACKUP_VERSION = 1;
const ACTIVITY_EXPORT_LIMIT = 1_000_000;

/**
 * Backup file. Money is stored as integer minor-unit strings so nothing passes through
 * floating point. `balances` records each group's member balances at export time; restore
 * recomputes them and refuses to finish if they differ.
 */
export interface BackupDocument {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  scope: 'group' | 'full';
  groups: BackupGroup[];
  members: BackupMember[];
  expenses: BackupExpense[];
  settlements: BackupSettlement[];
  activity: BackupActivity[];
  balances: Record<string, Record<string, string>>;
}

interface BackupGroup {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  currencyCode: string;
  status: 'active' | 'archived';
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
}

interface BackupMember {
  id: string;
  groupId: string;
  name: string;
  phone: string | null;
  role: 'manager' | 'participant';
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

interface BackupExpense {
  id: string;
  groupId: string;
  categoryId: string | null;
  description: string;
  amountMinor: string;
  splitMethod: 'equal' | 'percentage' | 'exact' | 'shares';
  expenseDate: string;
  notes: string | null;
  status: 'active' | 'deleted';
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  payers: Array<{ memberId: string; amountMinor: string }>;
  splits: Array<{ memberId: string; amountMinor: string; inputValue: string | null }>;
}

interface BackupSettlement {
  id: string;
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amountMinor: string;
  settlementDate: string;
  paymentMethod: PaymentMethod;
  notes: string | null;
  status: 'active' | 'reversed';
  createdAt: string;
  updatedAt: string;
  reversedAt: string | null;
  reversalReason: string | null;
}

interface BackupActivity {
  id: string;
  groupId: string | null;
  eventType: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadataJson: string | null;
  createdAt: string;
}

export interface RestoreSummary {
  groups: number;
  members: number;
  expenses: number;
  settlements: number;
}

/** Exports one group (`groupId`) or every group (`groupId` null). */
export async function exportBackup(
  uow: UnitOfWork,
  groupId: string | null,
): Promise<BackupDocument> {
  const repos = uow.repositories;
  const groups = groupId ? [await requireGroup(repos, groupId)] : await repos.groups.list();
  const doc: BackupDocument = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: nowIso(),
    scope: groupId ? 'group' : 'full',
    groups: [],
    members: [],
    expenses: [],
    settlements: [],
    activity: [],
    balances: {},
  };

  for (const group of groups) {
    doc.groups.push(toBackupGroup(group));
    const members = await repos.members.listByGroup(group.id);
    doc.members.push(...members.map(toBackupMember));

    const expenseRows = await repos.expenses.listByGroup(group.id, { includeDeleted: true });
    for (const row of expenseRows) {
      const detail = await repos.expenses.get(row.id);
      if (detail) doc.expenses.push(toBackupExpense(detail));
    }

    const settlements = await repos.settlements.listByGroup(group.id);
    doc.settlements.push(...settlements.map(toBackupSettlement));

    const activity = await repos.activity.listRecent(ACTIVITY_EXPORT_LIMIT, group.id);
    doc.activity.push(...activity.map(toBackupActivity));

    const view = await getGroupBalances(uow, group.id);
    doc.balances[group.id] = Object.fromEntries(
      view.balances.map((b) => [b.member.id, b.balanceMinor.toString()]),
    );
  }
  return doc;
}

/**
 * Restores a backup as NEW groups. Every ID is regenerated, so existing data is never overwritten.
 * Everything is written in one transaction; if any balance differs from the one recorded in the
 * file, the whole restore is rolled back.
 */
export async function restoreBackup(uow: UnitOfWork, raw: unknown): Promise<RestoreSummary> {
  const doc = parseBackup(raw);

  return uow.transaction(async (repos) => {
    const groupIds = remap(doc.groups.map((g) => g.id));
    const memberIds = remap(doc.members.map((m) => m.id));
    const expenseIds = remap(doc.expenses.map((e) => e.id));
    const settlementIds = remap(doc.settlements.map((s) => s.id));

    for (const group of doc.groups) {
      await repos.groups.insert({
        id: lookup(groupIds, group.id),
        name: group.name,
        description: group.description,
        icon: group.icon,
        currencyCode: group.currencyCode,
        status: group.status,
        startDate: group.startDate,
        endDate: group.endDate,
        createdAt: group.createdAt,
        updatedAt: group.updatedAt,
      });
    }

    for (const member of doc.members) {
      await repos.members.insert({
        id: lookup(memberIds, member.id),
        groupId: lookup(groupIds, member.groupId),
        name: member.name,
        phone: member.phone,
        avatarRef: null,
        role: member.role,
        status: member.status,
        createdAt: member.createdAt,
        updatedAt: member.updatedAt,
      });
    }

    for (const expense of doc.expenses) {
      const expenseNewId = lookup(expenseIds, expense.id);
      await repos.expenses.insert({
        id: expenseNewId,
        groupId: lookup(groupIds, expense.groupId),
        categoryId: expense.categoryId,
        description: expense.description,
        amountMinor: BigInt(expense.amountMinor),
        splitMethod: expense.splitMethod,
        expenseDate: expense.expenseDate,
        notes: expense.notes,
        payers: expense.payers.map((p) => ({
          id: newId(),
          memberId: lookup(memberIds, p.memberId),
          amountMinor: BigInt(p.amountMinor),
        })),
        splits: expense.splits.map((s) => ({
          id: newId(),
          memberId: lookup(memberIds, s.memberId),
          amountMinor: BigInt(s.amountMinor),
          inputValue: s.inputValue,
        })),
        createdAt: expense.createdAt,
        updatedAt: expense.updatedAt,
      });
      if (expense.status === 'deleted' && expense.deletedAt) {
        await repos.expenses.softDelete(expenseNewId, expense.deletedAt);
      }
    }

    for (const settlement of doc.settlements) {
      await repos.settlements.insert({
        id: lookup(settlementIds, settlement.id),
        groupId: lookup(groupIds, settlement.groupId),
        fromMemberId: lookup(memberIds, settlement.fromMemberId),
        toMemberId: lookup(memberIds, settlement.toMemberId),
        amountMinor: BigInt(settlement.amountMinor),
        settlementDate: settlement.settlementDate,
        paymentMethod: settlement.paymentMethod,
        notes: settlement.notes,
        status: 'active',
        createdAt: settlement.createdAt,
        updatedAt: settlement.updatedAt,
        reversedAt: null,
        reversalReason: null,
      });
      if (settlement.status === 'reversed') {
        await repos.settlements.reverse(
          lookup(settlementIds, settlement.id),
          settlement.reversalReason ?? 'Reversed before backup',
          settlement.reversedAt ?? nowIso(),
        );
      }
    }

    for (const entry of doc.activity) {
      await repos.activity.append({
        id: newId(),
        groupId: entry.groupId ? lookup(groupIds, entry.groupId) : null,
        eventType: entry.eventType,
        entityType: entry.entityType,
        entityId: entry.entityId
          ? remapEntity(entry.entityId, [memberIds, expenseIds, settlementIds, groupIds])
          : null,
        summary: entry.summary,
        metadataJson: entry.metadataJson,
        createdAt: entry.createdAt,
      });
    }

    for (const group of doc.groups) {
      const newGroupId = lookup(groupIds, group.id);
      await verifyBalances(repos, newGroupId, doc.balances[group.id] ?? {}, memberIds);
      await repos.activity.append({
        id: newId(),
        groupId: newGroupId,
        eventType: 'backup.restored',
        entityType: 'group',
        entityId: newGroupId,
        summary: `Restored "${group.name}" from a backup`,
        metadataJson: null,
        createdAt: nowIso(),
      });
    }

    return {
      groups: doc.groups.length,
      members: doc.members.length,
      expenses: doc.expenses.length,
      settlements: doc.settlements.length,
    };
  });
}

async function verifyBalances(
  repos: Repositories,
  newGroupId: string,
  expected: Record<string, string>,
  memberIds: Map<string, string>,
): Promise<void> {
  const members = await repos.members.listByGroup(newGroupId);
  const source = await repos.expenses.balanceSource(newGroupId);
  const actual = calculateMemberBalances({
    groupId: newGroupId,
    memberIds: members.map((m) => m.id),
    expenses: source.expenses,
    settlements: source.settlements,
  });
  const expectedNew = new Map<string, string>();
  for (const [oldId, value] of Object.entries(expected)) {
    const mapped = memberIds.get(oldId);
    if (!mapped) throw new ApplicationError('VALIDATION', 'This backup file is damaged');
    expectedNew.set(mapped, value);
  }
  for (const member of members) {
    const want = expectedNew.get(member.id) ?? '0';
    if ((actual.get(member.id) ?? 0n).toString() !== want) {
      throw new ApplicationError(
        'VALIDATION',
        'The balances in this backup do not match its records, so nothing was restored',
      );
    }
  }
}

/** Activity entries point at a group, member, expense or settlement; keep the reference if it is not in the file. */
function remapEntity(oldId: string, maps: Array<Map<string, string>>): string {
  for (const map of maps) {
    const mapped = map.get(oldId);
    if (mapped) return mapped;
  }
  return oldId;
}

function remap(oldIds: string[]): Map<string, string> {
  return new Map(oldIds.map((id) => [id, newId()]));
}

function lookup(map: Map<string, string>, oldId: string): string {
  const mapped = map.get(oldId);
  if (!mapped) throw new ApplicationError('VALIDATION', 'This backup file is damaged');
  return mapped;
}

async function requireGroup(repos: Repositories, groupId: string): Promise<GroupRecord> {
  const group = await repos.groups.get(groupId);
  if (!group) throw new ApplicationError('NOT_FOUND', 'That group no longer exists');
  return group;
}

function toBackupGroup(g: GroupRecord): BackupGroup {
  return {
    id: g.id,
    name: g.name,
    description: g.description,
    icon: g.icon,
    currencyCode: g.currencyCode,
    status: g.status,
    startDate: g.startDate,
    endDate: g.endDate,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
  };
}

function toBackupMember(m: MemberRow): BackupMember {
  return {
    id: m.id,
    groupId: m.groupId,
    name: m.name,
    phone: m.phone,
    role: m.role,
    status: m.status,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

function toBackupExpense(d: ExpenseDetail): BackupExpense {
  const e = d.expense;
  return {
    id: e.id,
    groupId: e.groupId,
    categoryId: e.categoryId,
    description: e.description,
    amountMinor: e.amountMinor.toString(),
    splitMethod: e.splitMethod,
    expenseDate: e.expenseDate,
    notes: e.notes,
    status: e.status,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    deletedAt: e.deletedAt,
    payers: d.payers.map((p) => ({ memberId: p.memberId, amountMinor: p.amountMinor.toString() })),
    splits: d.splits.map((s) => ({
      memberId: s.memberId,
      amountMinor: s.amountMinor.toString(),
      inputValue: s.inputValue,
    })),
  };
}

function toBackupSettlement(s: SettlementRow): BackupSettlement {
  return {
    id: s.id,
    groupId: s.groupId,
    fromMemberId: s.fromMemberId,
    toMemberId: s.toMemberId,
    amountMinor: s.amountMinor.toString(),
    settlementDate: s.settlementDate,
    paymentMethod: s.paymentMethod,
    notes: s.notes,
    status: s.status,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    reversedAt: s.reversedAt,
    reversalReason: s.reversalReason,
  };
}

function toBackupActivity(a: ActivityRow): BackupActivity {
  return {
    id: a.id,
    groupId: a.groupId,
    eventType: a.eventType,
    entityType: a.entityType,
    entityId: a.entityId,
    summary: a.summary,
    metadataJson: a.metadataJson,
    createdAt: a.createdAt,
  };
}

// ---- Parsing and validation ---------------------------------------------------------------

const INVALID = 'This file is not a valid bbnsplit backup';
const AMOUNT = /^\d+$/;
const SPLIT_METHODS = ['equal', 'percentage', 'exact', 'shares'];
const PAYMENT_METHODS = ['cash', 'bank', 'upi', 'other'];

function invalid(): never {
  throw new ApplicationError('VALIDATION', INVALID);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function list(doc: Record<string, unknown>, key: string): Record<string, unknown>[] {
  const value = doc[key];
  if (!Array.isArray(value) || !value.every(isRecord)) invalid();
  return value;
}

function text(obj: Record<string, unknown>, key: string): string {
  const value = obj[key];
  if (typeof value !== 'string') invalid();
  return value;
}

function nullableText(obj: Record<string, unknown>, key: string): string | null {
  const value = obj[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') invalid();
  return value;
}

function amount(obj: Record<string, unknown>, key: string): string {
  const value = text(obj, key);
  if (!AMOUNT.test(value)) invalid();
  return value;
}

function oneOf<T extends string>(obj: Record<string, unknown>, key: string, allowed: string[]): T {
  const value = text(obj, key);
  if (!allowed.includes(value)) invalid();
  return value as T;
}

/** Checks the shape of a backup file. Domain rules are enforced again when records are written. */
export function parseBackup(raw: unknown): BackupDocument {
  if (!isRecord(raw) || raw.format !== BACKUP_FORMAT) invalid();
  if (raw.version !== BACKUP_VERSION) {
    throw new ApplicationError('VALIDATION', 'This backup was made by a newer version of the app');
  }
  if (typeof raw.exportedAt !== 'string') invalid();
  const balances = raw.balances;
  if (!isRecord(balances)) invalid();

  const groups = list(raw, 'groups').map((g) => ({
    id: text(g, 'id'),
    name: text(g, 'name'),
    description: nullableText(g, 'description'),
    icon: nullableText(g, 'icon'),
    currencyCode: text(g, 'currencyCode'),
    status: oneOf<'active' | 'archived'>(g, 'status', ['active', 'archived']),
    startDate: nullableText(g, 'startDate'),
    endDate: nullableText(g, 'endDate'),
    createdAt: text(g, 'createdAt'),
    updatedAt: text(g, 'updatedAt'),
  }));

  const members = list(raw, 'members').map((m) => ({
    id: text(m, 'id'),
    groupId: text(m, 'groupId'),
    name: text(m, 'name'),
    phone: nullableText(m, 'phone'),
    role: oneOf<'manager' | 'participant'>(m, 'role', ['manager', 'participant']),
    status: oneOf<'active' | 'inactive'>(m, 'status', ['active', 'inactive']),
    createdAt: text(m, 'createdAt'),
    updatedAt: text(m, 'updatedAt'),
  }));

  const expenses = list(raw, 'expenses').map((e) => ({
    id: text(e, 'id'),
    groupId: text(e, 'groupId'),
    categoryId: nullableText(e, 'categoryId'),
    description: text(e, 'description'),
    amountMinor: amount(e, 'amountMinor'),
    splitMethod: oneOf<BackupExpense['splitMethod']>(e, 'splitMethod', SPLIT_METHODS),
    expenseDate: text(e, 'expenseDate'),
    notes: nullableText(e, 'notes'),
    status: oneOf<'active' | 'deleted'>(e, 'status', ['active', 'deleted']),
    createdAt: text(e, 'createdAt'),
    updatedAt: text(e, 'updatedAt'),
    deletedAt: nullableText(e, 'deletedAt'),
    payers: rows(e, 'payers'),
    splits: rows(e, 'splits').map((s) => ({
      memberId: text(s, 'memberId'),
      amountMinor: amount(s, 'amountMinor'),
      inputValue: nullableText(s, 'inputValue'),
    })),
  }));

  const settlements = list(raw, 'settlements').map((s) => ({
    id: text(s, 'id'),
    groupId: text(s, 'groupId'),
    fromMemberId: text(s, 'fromMemberId'),
    toMemberId: text(s, 'toMemberId'),
    amountMinor: amount(s, 'amountMinor'),
    settlementDate: text(s, 'settlementDate'),
    paymentMethod: oneOf<PaymentMethod>(s, 'paymentMethod', PAYMENT_METHODS),
    notes: nullableText(s, 'notes'),
    status: oneOf<'active' | 'reversed'>(s, 'status', ['active', 'reversed']),
    createdAt: text(s, 'createdAt'),
    updatedAt: text(s, 'updatedAt'),
    reversedAt: nullableText(s, 'reversedAt'),
    reversalReason: nullableText(s, 'reversalReason'),
  }));

  const activity = list(raw, 'activity').map((a) => ({
    id: text(a, 'id'),
    groupId: nullableText(a, 'groupId'),
    eventType: text(a, 'eventType'),
    entityType: text(a, 'entityType'),
    entityId: nullableText(a, 'entityId'),
    summary: text(a, 'summary'),
    metadataJson: nullableText(a, 'metadataJson'),
    createdAt: text(a, 'createdAt'),
  }));

  const balanceMap: Record<string, Record<string, string>> = {};
  for (const [groupId, perMember] of Object.entries(balances)) {
    if (!isRecord(perMember)) invalid();
    balanceMap[groupId] = {};
    for (const [memberId, value] of Object.entries(perMember)) {
      if (typeof value !== 'string' || !/^-?\d+$/.test(value)) invalid();
      balanceMap[groupId][memberId] = value;
    }
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: raw.exportedAt,
    scope: raw.scope === 'group' ? 'group' : 'full',
    groups,
    members,
    expenses,
    settlements,
    activity,
    balances: balanceMap,
  };
}

function rows(
  obj: Record<string, unknown>,
  key: string,
): Array<{ memberId: string; amountMinor: string }> {
  const value = obj[key];
  if (!Array.isArray(value) || !value.every(isRecord)) invalid();
  return value.map((r) => ({
    memberId: text(r, 'memberId'),
    amountMinor: amount(r, 'amountMinor'),
  }));
}
