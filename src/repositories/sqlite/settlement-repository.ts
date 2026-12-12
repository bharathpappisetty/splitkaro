import { calculateMemberBalances, type SettlementRecord } from '@/domain';
import { DatabaseError } from '@/database/database-error';
import type { SqlExecutor } from '@/database/sql-executor';
import type { PaymentMethod, SettlementRepository, SettlementRow } from '../interfaces';
import { fromDbAmount, nullable, toDbAmount } from './mappers';

type SettlementDbRow = {
  id: string;
  group_id: string;
  from_member_id: string;
  to_member_id: string;
  amount_minor: number;
  settlement_date: string;
  payment_method: PaymentMethod;
  notes: string | null;
  status: 'active' | 'reversed';
  created_at: string;
  updated_at: string;
  reversed_at: string | null;
  reversal_reason: string | null;
};

function toRow(row: SettlementDbRow): SettlementRow {
  return {
    id: row.id,
    groupId: row.group_id,
    fromMemberId: row.from_member_id,
    toMemberId: row.to_member_id,
    amountMinor: fromDbAmount(row.amount_minor),
    settlementDate: row.settlement_date,
    paymentMethod: row.payment_method,
    notes: nullable(row.notes),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    reversedAt: nullable(row.reversed_at),
    reversalReason: nullable(row.reversal_reason),
  };
}

export class SqliteSettlementRepository implements SettlementRepository {
  constructor(private readonly db: SqlExecutor) {}

  async listByGroup(groupId: string): Promise<SettlementRow[]> {
    const rows = await this.db.query<SettlementDbRow>(
      'SELECT * FROM settlements WHERE group_id = ? ORDER BY settlement_date DESC, created_at DESC',
      [groupId],
    );
    return rows.map(toRow);
  }

  async get(id: string): Promise<SettlementRow | null> {
    const rows = await this.db.query<SettlementDbRow>('SELECT * FROM settlements WHERE id = ?', [
      id,
    ]);
    return rows[0] ? toRow(rows[0]) : null;
  }

  /** Active settlements in the domain shape, for balance calculation. */
  async activeRecords(groupId: string): Promise<SettlementRecord[]> {
    const rows = await this.db.query<SettlementDbRow>(
      "SELECT * FROM settlements WHERE group_id = ? AND status = 'active'",
      [groupId],
    );
    return rows.map((row) => ({
      id: row.id,
      groupId: row.group_id,
      fromMemberId: row.from_member_id,
      toMemberId: row.to_member_id,
      amountMinor: fromDbAmount(row.amount_minor),
      status: 'active' as const,
    }));
  }

  async insert(settlement: SettlementRow): Promise<void> {
    await this.db.transaction(async (tx) => {
      const memberRows = await tx.query<{ id: string }>(
        'SELECT id FROM members WHERE group_id = ?',
        [settlement.groupId],
      );
      // Domain rules: positive amount, different sender and receiver, both in the same group.
      calculateMemberBalances({
        groupId: settlement.groupId,
        memberIds: memberRows.map((row) => row.id),
        expenses: [],
        settlements: [
          {
            id: settlement.id,
            groupId: settlement.groupId,
            fromMemberId: settlement.fromMemberId,
            toMemberId: settlement.toMemberId,
            amountMinor: settlement.amountMinor,
            status: 'active',
          },
        ],
      });

      await tx.run(
        `INSERT INTO settlements (id, group_id, from_member_id, to_member_id, amount_minor, settlement_date,
                                  payment_method, notes, status, created_at, updated_at, reversed_at, reversal_reason)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, NULL, NULL)`,
        [
          settlement.id,
          settlement.groupId,
          settlement.fromMemberId,
          settlement.toMemberId,
          toDbAmount(settlement.amountMinor),
          settlement.settlementDate,
          settlement.paymentMethod,
          settlement.notes,
          settlement.createdAt,
          settlement.updatedAt,
        ],
      );
    });
  }

  /** Reversal keeps the row for audit history; it only stops counting toward balances. */
  async reverse(id: string, reason: string, at: string): Promise<void> {
    if (reason.trim() === '') {
      throw new DatabaseError(
        'CONSTRAINT_VIOLATION',
        'A reason is required to reverse a settlement',
      );
    }
    await this.db.transaction(async (tx) => {
      const rows = await tx.query<{ status: string }>(
        'SELECT status FROM settlements WHERE id = ?',
        [id],
      );
      if (rows[0]?.status !== 'active') {
        throw new DatabaseError('NOT_FOUND', `No active settlement ${id} to reverse`);
      }
      await tx.run(
        "UPDATE settlements SET status = 'reversed', reversed_at = ?, reversal_reason = ?, updated_at = ? WHERE id = ?",
        [at, reason.trim(), at, id],
      );
    });
  }
}
