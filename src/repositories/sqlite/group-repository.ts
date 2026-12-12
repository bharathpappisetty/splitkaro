import type { SqlExecutor } from '@/database/sql-executor';
import type { GroupRecord, GroupRepository, GroupStatus } from '../interfaces';
import { nullable } from './mappers';

type GroupRow = {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  currency_code: string;
  status: GroupStatus;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
};

function toRecord(row: GroupRow): GroupRecord {
  return {
    id: row.id,
    name: row.name,
    description: nullable(row.description),
    icon: nullable(row.icon),
    currencyCode: row.currency_code,
    status: row.status,
    startDate: nullable(row.start_date),
    endDate: nullable(row.end_date),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SqliteGroupRepository implements GroupRepository {
  constructor(private readonly db: SqlExecutor) {}

  async list(): Promise<GroupRecord[]> {
    const rows = await this.db.query<GroupRow>('SELECT * FROM groups ORDER BY created_at DESC');
    return rows.map(toRecord);
  }

  async get(id: string): Promise<GroupRecord | null> {
    const rows = await this.db.query<GroupRow>('SELECT * FROM groups WHERE id = ?', [id]);
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async insert(group: GroupRecord): Promise<void> {
    await this.db.run(
      `INSERT INTO groups (id, name, description, icon, currency_code, status, start_date, end_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        group.id,
        group.name,
        group.description,
        group.icon,
        group.currencyCode,
        group.status,
        group.startDate,
        group.endDate,
        group.createdAt,
        group.updatedAt,
      ],
    );
  }

  async update(group: Parameters<GroupRepository['update']>[0]): Promise<void> {
    await this.db.run(
      `UPDATE groups SET name = ?, description = ?, icon = ?, start_date = ?, end_date = ?, updated_at = ?
       WHERE id = ?`,
      [
        group.name,
        group.description,
        group.icon,
        group.startDate,
        group.endDate,
        group.updatedAt,
        group.id,
      ],
    );
  }

  async setStatus(id: string, status: GroupStatus, updatedAt: string): Promise<void> {
    await this.db.run('UPDATE groups SET status = ?, updated_at = ? WHERE id = ?', [
      status,
      updatedAt,
      id,
    ]);
  }
}
