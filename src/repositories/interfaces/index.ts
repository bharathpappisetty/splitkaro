import type {
  ExpenseRecord,
  PayerRecord,
  SettlementRecord,
  SplitMethod,
  SplitRecord,
} from '@/domain';

export type GroupStatus = 'active' | 'archived';
export type MemberRole = 'manager' | 'participant';
export type MemberStatus = 'active' | 'inactive';
export type PaymentMethod = 'cash' | 'bank' | 'upi' | 'other';

export interface GroupRecord {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  currencyCode: string;
  status: GroupStatus;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MemberRow {
  id: string;
  groupId: string;
  name: string;
  phone: string | null;
  avatarRef: string | null;
  role: MemberRole;
  status: MemberStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseRow {
  id: string;
  groupId: string;
  categoryId: string | null;
  description: string;
  amountMinor: bigint;
  splitMethod: SplitMethod;
  expenseDate: string;
  notes: string | null;
  status: 'active' | 'deleted';
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface SplitDetail extends SplitRecord {
  inputValue: string | null;
}

/** An expense with its payer and split rows, as stored. */
export interface ExpenseDetail {
  expense: ExpenseRow;
  payers: PayerRecord[];
  splits: SplitDetail[];
}

/** Everything the balance calculator needs for one group. */
export interface BalanceSource {
  expenses: ExpenseRecord[];
  settlements: SettlementRecord[];
}

export interface NewExpense {
  id: string;
  groupId: string;
  categoryId: string | null;
  description: string;
  amountMinor: bigint;
  splitMethod: SplitMethod;
  expenseDate: string;
  notes: string | null;
  payers: Array<PayerRecord & { id: string }>;
  splits: Array<SplitDetail & { id: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface SettlementRow {
  id: string;
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amountMinor: bigint;
  settlementDate: string;
  paymentMethod: PaymentMethod;
  notes: string | null;
  status: 'active' | 'reversed';
  createdAt: string;
  updatedAt: string;
  reversedAt: string | null;
  reversalReason: string | null;
}

export interface ActivityRow {
  id: string;
  groupId: string | null;
  eventType: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadataJson: string | null;
  createdAt: string;
}

export interface GroupRepository {
  list(): Promise<GroupRecord[]>;
  get(id: string): Promise<GroupRecord | null>;
  insert(group: GroupRecord): Promise<void>;
  update(
    group: Pick<
      GroupRecord,
      'id' | 'name' | 'description' | 'icon' | 'startDate' | 'endDate' | 'updatedAt'
    >,
  ): Promise<void>;
  setStatus(id: string, status: GroupStatus, updatedAt: string): Promise<void>;
}

export interface MemberRepository {
  listByGroup(groupId: string): Promise<MemberRow[]>;
  get(id: string): Promise<MemberRow | null>;
  insert(member: MemberRow): Promise<void>;
  update(
    member: Pick<MemberRow, 'id' | 'name' | 'phone' | 'avatarRef' | 'role' | 'updatedAt'>,
  ): Promise<void>;
  setStatus(id: string, status: MemberStatus, updatedAt: string): Promise<void>;
}

export interface ExpenseRepository {
  listByGroup(groupId: string, options?: { includeDeleted?: boolean }): Promise<ExpenseRow[]>;
  get(id: string): Promise<ExpenseDetail | null>;
  /** Validates against the domain rules, then writes the expense and its rows in one transaction. */
  insert(expense: NewExpense): Promise<void>;
  /** Replaces the expense and all its payer and split rows atomically. No duplicate rows remain. */
  replace(expense: NewExpense): Promise<void>;
  softDelete(id: string, at: string): Promise<void>;
  /** Re-validates the stored expense before making it active again. */
  restore(id: string, at: string): Promise<void>;
  balanceSource(groupId: string): Promise<BalanceSource>;
}

export interface SettlementRepository {
  listByGroup(groupId: string): Promise<SettlementRow[]>;
  get(id: string): Promise<SettlementRow | null>;
  insert(settlement: SettlementRow): Promise<void>;
  reverse(id: string, reason: string, at: string): Promise<void>;
}

export interface CategoryRow {
  id: string;
  name: string;
  icon: string | null;
  isDefault: boolean;
}

export interface CategoryRepository {
  listActive(): Promise<CategoryRow[]>;
}

export interface ActivityRepository {
  append(entry: ActivityRow): Promise<void>;
  listByGroup(groupId: string, limit: number): Promise<ActivityRow[]>;
  /** Newest first. With `groupId` null, returns entries for all groups (not app-level events). */
  listRecent(limit: number, groupId: string | null): Promise<ActivityRow[]>;
}

export interface Repositories {
  groups: GroupRepository;
  members: MemberRepository;
  expenses: ExpenseRepository;
  settlements: SettlementRepository;
  activity: ActivityRepository;
  categories: CategoryRepository;
}

/**
 * Provides repositories to application use cases without exposing SQL or the database driver.
 * `repositories` is for reads. `transaction` runs a write set atomically.
 */
export interface UnitOfWork {
  readonly repositories: Repositories;
  transaction<T>(work: (repos: Repositories) => Promise<T>): Promise<T>;
}
