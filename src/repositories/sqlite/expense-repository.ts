import { calculateMemberBalances, type ExpenseRecord, type SplitMethod } from '@/domain';
import { DatabaseError } from '@/database/database-error';
import type { SqlExecutor } from '@/database/sql-executor';
import type {
  BalanceSource,
  ExpenseDetail,
  ExpenseRepository,
  ExpenseRow,
  NewExpense,
  SplitDetail,
} from '../interfaces';
import { fromDbAmount, nullable, toDbAmount } from './mappers';
import { SqliteSettlementRepository } from './settlement-repository';

type ExpenseDbRow = {
  id: string;
  group_id: string;
  category_id: string | null;
  description: string;
  amount_minor: number;
  split_method: SplitMethod;
  expense_date: string;
  notes: string | null;
  status: 'active' | 'deleted';
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type PayerDbRow = { id: string; expense_id: string; member_id: string; amount_minor: number };
type SplitDbRow = {
  id: string;
  expense_id: string;
  member_id: string;
  amount_minor: number;
  input_value: string | null;
};

function toExpense(row: ExpenseDbRow): ExpenseRow {
  return {
    id: row.id,
    groupId: row.group_id,
    categoryId: nullable(row.category_id),
    description: row.description,
    amountMinor: fromDbAmount(row.amount_minor),
    splitMethod: row.split_method,
    expenseDate: row.expense_date,
    notes: nullable(row.notes),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: nullable(row.deleted_at),
  };
}

export class SqliteExpenseRepository implements ExpenseRepository {
  constructor(private readonly db: SqlExecutor) {}

  async listByGroup(
    groupId: string,
    options: { includeDeleted?: boolean } = {},
  ): Promise<ExpenseRow[]> {
    const statusFilter = options.includeDeleted ? '' : "AND status = 'active'";
    const rows = await this.db.query<ExpenseDbRow>(
      `SELECT * FROM expenses WHERE group_id = ? ${statusFilter} ORDER BY expense_date DESC, created_at DESC`,
      [groupId],
    );
    return rows.map(toExpense);
  }

  async get(id: string): Promise<ExpenseDetail | null> {
    const rows = await this.db.query<ExpenseDbRow>('SELECT * FROM expenses WHERE id = ?', [id]);
    if (!rows[0]) return null;
    const [payers, splits] = await Promise.all([this.loadPayers(id), this.loadSplits(id)]);
    return { expense: toExpense(rows[0]), payers, splits };
  }

  async insert(expense: NewExpense): Promise<void> {
    await this.db.transaction(async (tx) => {
      await assertValid(tx, expense);
      await tx.run(
        `INSERT INTO expenses (id, group_id, category_id, description, amount_minor, split_method, expense_date,
                               notes, status, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, NULL)`,
        [
          expense.id,
          expense.groupId,
          expense.categoryId,
          expense.description,
          toDbAmount(expense.amountMinor),
          expense.splitMethod,
          expense.expenseDate,
          expense.notes,
          expense.createdAt,
          expense.updatedAt,
        ],
      );
      await writeAllocations(tx, expense);
    });
  }

  async replace(expense: NewExpense): Promise<void> {
    await this.db.transaction(async (tx) => {
      const existing = await tx.query<{ status: string }>(
        'SELECT status FROM expenses WHERE id = ?',
        [expense.id],
      );
      if (!existing[0]) {
        throw new DatabaseError('NOT_FOUND', `Expense ${expense.id} does not exist`);
      }
      if (existing[0].status !== 'active') {
        throw new DatabaseError(
          'CONSTRAINT_VIOLATION',
          'Restore a deleted expense before editing it',
        );
      }
      await assertValid(tx, expense);

      await tx.run(
        `UPDATE expenses SET category_id = ?, description = ?, amount_minor = ?, split_method = ?,
                             expense_date = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
        [
          expense.categoryId,
          expense.description,
          toDbAmount(expense.amountMinor),
          expense.splitMethod,
          expense.expenseDate,
          expense.notes,
          expense.updatedAt,
          expense.id,
        ],
      );
      await tx.run('DELETE FROM expense_payers WHERE expense_id = ?', [expense.id]);
      await tx.run('DELETE FROM expense_splits WHERE expense_id = ?', [expense.id]);
      await writeAllocations(tx, expense);
    });
  }

  async softDelete(id: string, at: string): Promise<void> {
    await this.db.run(
      "UPDATE expenses SET status = 'deleted', deleted_at = ?, updated_at = ? WHERE id = ?",
      [at, at, id],
    );
  }

  async restore(id: string, at: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const detail = await loadDetail(tx, id);
      if (!detail) {
        throw new DatabaseError('NOT_FOUND', `Expense ${id} does not exist`);
      }
      const memberIds = await memberIdsOf(tx, detail.expense.groupId);
      // Revalidates relationships and totals (same group, payer and split sums) before restoring.
      calculateMemberBalances({
        groupId: detail.expense.groupId,
        memberIds,
        expenses: [
          toRecord(
            detail.expense.groupId,
            detail.expense.id,
            detail.expense.amountMinor,
            detail.payers,
            detail.splits,
          ),
        ],
        settlements: [],
      });
      await tx.run(
        "UPDATE expenses SET status = 'active', deleted_at = NULL, updated_at = ? WHERE id = ?",
        [at, id],
      );
    });
  }

  async balanceSource(groupId: string): Promise<BalanceSource> {
    const [payerRows, splitRows, expenseRows] = await Promise.all([
      this.db.query<PayerDbRow>(
        `SELECT p.* FROM expense_payers p JOIN expenses e ON e.id = p.expense_id
         WHERE e.group_id = ? AND e.status = 'active'`,
        [groupId],
      ),
      this.db.query<SplitDbRow>(
        `SELECT s.* FROM expense_splits s JOIN expenses e ON e.id = s.expense_id
         WHERE e.group_id = ? AND e.status = 'active'`,
        [groupId],
      ),
      this.db.query<ExpenseDbRow>(
        "SELECT * FROM expenses WHERE group_id = ? AND status = 'active'",
        [groupId],
      ),
    ]);

    const expenses: ExpenseRecord[] = expenseRows.map((row) => {
      const expense = toExpense(row);
      return toRecord(
        groupId,
        expense.id,
        expense.amountMinor,
        payerRows.filter((p) => p.expense_id === expense.id).map(toPayer),
        splitRows.filter((s) => s.expense_id === expense.id).map(toSplit),
      );
    });

    const settlements = await new SqliteSettlementRepository(this.db).activeRecords(groupId);
    return { expenses, settlements };
  }

  private async loadPayers(expenseId: string) {
    const rows = await this.db.query<PayerDbRow>(
      'SELECT * FROM expense_payers WHERE expense_id = ?',
      [expenseId],
    );
    return rows.map(toPayer);
  }

  private async loadSplits(expenseId: string): Promise<SplitDetail[]> {
    const rows = await this.db.query<SplitDbRow>(
      'SELECT * FROM expense_splits WHERE expense_id = ?',
      [expenseId],
    );
    return rows.map(toSplit);
  }
}

async function loadDetail(db: SqlExecutor, id: string): Promise<ExpenseDetail | null> {
  const rows = await db.query<ExpenseDbRow>('SELECT * FROM expenses WHERE id = ?', [id]);
  if (!rows[0]) return null;
  const payers = (
    await db.query<PayerDbRow>('SELECT * FROM expense_payers WHERE expense_id = ?', [id])
  ).map(toPayer);
  const splits = (
    await db.query<SplitDbRow>('SELECT * FROM expense_splits WHERE expense_id = ?', [id])
  ).map(toSplit);
  return { expense: toExpense(rows[0]), payers, splits };
}

async function memberIdsOf(db: SqlExecutor, groupId: string): Promise<string[]> {
  const rows = await db.query<{ id: string }>('SELECT id FROM members WHERE group_id = ?', [
    groupId,
  ]);
  return rows.map((row) => row.id);
}

/** Runs the domain invariants on the proposed expense before anything is written. */
async function assertValid(db: SqlExecutor, expense: NewExpense): Promise<void> {
  const memberIds = await memberIdsOf(db, expense.groupId);
  calculateMemberBalances({
    groupId: expense.groupId,
    memberIds,
    expenses: [
      toRecord(expense.groupId, expense.id, expense.amountMinor, expense.payers, expense.splits),
    ],
    settlements: [],
  });
}

async function writeAllocations(tx: SqlExecutor, expense: NewExpense): Promise<void> {
  for (const payer of expense.payers) {
    await tx.run(
      'INSERT INTO expense_payers (id, expense_id, member_id, amount_minor) VALUES (?, ?, ?, ?)',
      [payer.id, expense.id, payer.memberId, toDbAmount(payer.amountMinor)],
    );
  }
  for (const split of expense.splits) {
    await tx.run(
      `INSERT INTO expense_splits (id, expense_id, member_id, amount_minor, input_value, input_unit)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        split.id,
        expense.id,
        split.memberId,
        toDbAmount(split.amountMinor),
        split.inputValue,
        expense.splitMethod,
      ],
    );
  }
}

function toRecord(
  groupId: string,
  id: string,
  amountMinor: bigint,
  payers: ExpenseRecord['payers'],
  splits: ExpenseRecord['splits'],
): ExpenseRecord {
  return { id, groupId, amountMinor, status: 'active', payers, splits };
}

function toPayer(row: PayerDbRow) {
  return { memberId: row.member_id, amountMinor: fromDbAmount(row.amount_minor) };
}

function toSplit(row: SplitDbRow): SplitDetail {
  return {
    memberId: row.member_id,
    amountMinor: fromDbAmount(row.amount_minor),
    inputValue: nullable(row.input_value),
  };
}
