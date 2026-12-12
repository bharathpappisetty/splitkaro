import type { SqlExecutor } from './sql-executor';
import { DatabaseError } from './database-error';

export interface Migration {
  /** Consecutive integers starting at 1. Stored in PRAGMA user_version. */
  version: number;
  name: string;
  statements: string;
}

/**
 * Applies pending migrations in order. Each migration and its version bump run in one
 * transaction, so a failed migration leaves the database at the previous version.
 */
export async function runMigrations(
  db: SqlExecutor,
  migrations: readonly Migration[],
): Promise<number> {
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new DatabaseError('MIGRATION_FAILED', `Migration ${migration.name} is out of sequence`);
    }
  });

  const current = await readSchemaVersion(db);
  const latest = migrations.length;
  if (current > latest) {
    throw new DatabaseError(
      'SCHEMA_TOO_NEW',
      `Database schema v${current} is newer than this app supports (v${latest})`,
    );
  }

  for (const migration of migrations) {
    if (migration.version <= current) continue;
    try {
      await db.transaction(async (tx) => {
        await tx.exec(migration.statements);
        await tx.exec(`PRAGMA user_version = ${migration.version}`);
      });
    } catch (error) {
      throw new DatabaseError(
        'MIGRATION_FAILED',
        `Migration ${migration.version} (${migration.name}) failed`,
        { cause: error },
      );
    }
  }
  return latest;
}

export async function readSchemaVersion(db: SqlExecutor): Promise<number> {
  const rows = await db.query<{ user_version: number }>('PRAGMA user_version');
  return Number(rows[0]?.user_version ?? 0);
}
