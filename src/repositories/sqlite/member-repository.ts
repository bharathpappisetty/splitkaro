import type { SqlExecutor } from '@/database/sql-executor';
import type { MemberRepository, MemberRow, MemberRole, MemberStatus } from '../interfaces';
import { nullable } from './mappers';

type MemberDbRow = {
  id: string;
  group_id: string;
  name: string;
  phone: string | null;
  avatar_ref: string | null;
  role: MemberRole;
  status: MemberStatus;
  created_at: string;
  updated_at: string;
};

function toRow(row: MemberDbRow): MemberRow {
  return {
    id: row.id,
    groupId: row.group_id,
    name: row.name,
    phone: nullable(row.phone),
    avatarRef: nullable(row.avatar_ref),
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SqliteMemberRepository implements MemberRepository {
  constructor(private readonly db: SqlExecutor) {}

  async listByGroup(groupId: string): Promise<MemberRow[]> {
    // Join order: members are listed as they were added.
    const rows = await this.db.query<MemberDbRow>(
      'SELECT * FROM members WHERE group_id = ? ORDER BY created_at, id',
      [groupId],
    );
    return rows.map(toRow);
  }

  async get(id: string): Promise<MemberRow | null> {
    const rows = await this.db.query<MemberDbRow>('SELECT * FROM members WHERE id = ?', [id]);
    return rows[0] ? toRow(rows[0]) : null;
  }

  async insert(member: MemberRow): Promise<void> {
    await this.db.run(
      `INSERT INTO members (id, group_id, name, phone, avatar_ref, role, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        member.id,
        member.groupId,
        member.name,
        member.phone,
        member.avatarRef,
        member.role,
        member.status,
        member.createdAt,
        member.updatedAt,
      ],
    );
  }

  async update(member: Parameters<MemberRepository['update']>[0]): Promise<void> {
    await this.db.run(
      'UPDATE members SET name = ?, phone = ?, avatar_ref = ?, role = ?, updated_at = ? WHERE id = ?',
      [member.name, member.phone, member.avatarRef, member.role, member.updatedAt, member.id],
    );
  }

  async setStatus(id: string, status: MemberStatus, updatedAt: string): Promise<void> {
    await this.db.run('UPDATE members SET status = ?, updated_at = ? WHERE id = ?', [
      status,
      updatedAt,
      id,
    ]);
  }
}
