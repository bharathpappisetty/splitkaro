import type { SqlExecutor } from '@/database/sql-executor';
import type { ActivityRepository, ActivityRow } from '../interfaces';
import { nullable } from './mappers';

type ActivityDbRow = {
  id: string;
  group_id: string | null;
  event_type: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  metadata_json: string | null;
  created_at: string;
};

export class SqliteActivityRepository implements ActivityRepository {
  constructor(private readonly db: SqlExecutor) {}

  async append(entry: ActivityRow): Promise<void> {
    await this.db.run(
      `INSERT INTO activity_log (id, group_id, event_type, entity_type, entity_id, summary, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.id,
        entry.groupId,
        entry.eventType,
        entry.entityType,
        entry.entityId,
        entry.summary,
        entry.metadataJson,
        entry.createdAt,
      ],
    );
  }

  async listByGroup(groupId: string, limit: number): Promise<ActivityRow[]> {
    return this.listRecent(limit, groupId);
  }

  async listRecent(limit: number, groupId: string | null): Promise<ActivityRow[]> {
    const rows = await this.db.query<ActivityDbRow>(
      `SELECT * FROM activity_log
       WHERE (? IS NULL AND group_id IS NOT NULL) OR group_id = ?
       ORDER BY created_at DESC, id DESC LIMIT ?`,
      [groupId, groupId, limit],
    );
    return rows.map((row) => ({
      id: row.id,
      groupId: nullable(row.group_id),
      eventType: row.event_type,
      entityType: row.entity_type,
      entityId: nullable(row.entity_id),
      summary: row.summary,
      metadataJson: nullable(row.metadata_json),
      createdAt: row.created_at,
    }));
  }
}
