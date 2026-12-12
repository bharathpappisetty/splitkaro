import { CapacitorSQLite } from '@capacitor-community/sqlite';
import { Capacitor } from '@capacitor/core';
import { CapacitorSqlExecutor } from './capacitor-executor';
import { DatabaseError } from './database-error';
import { runMigrations } from './migrations';
import { initialSchema } from './migrations/001-initial';
import type { SqlExecutor } from './sql-executor';

export const DATABASE_NAME = 'splitkaro';

const MIGRATIONS = [initialSchema];

let opening: Promise<SqlExecutor> | null = null;

/**
 * Opens the local database once per app session: creates the connection, enables foreign keys
 * and applies pending migrations. Repeated calls share the same promise.
 *
 * Native SQLite runs only on Android/iOS. On the web (`quasar dev` in a browser) this rejects
 * with UNSUPPORTED_PLATFORM until a web SQLite store is added.
 */
export function openDatabase(): Promise<SqlExecutor> {
  opening ??= initialise().catch((error: unknown) => {
    opening = null; // allow a retry after a failure, e.g. from the splash screen
    throw error instanceof DatabaseError
      ? error
      : new DatabaseError('OPEN_FAILED', 'Could not open the local database', { cause: error });
  });
  return opening;
}

async function initialise(): Promise<SqlExecutor> {
  if (!Capacitor.isNativePlatform()) {
    throw new DatabaseError('UNSUPPORTED_PLATFORM', 'Local SQLite storage needs the Android app');
  }

  await CapacitorSQLite.createConnection({
    database: DATABASE_NAME,
    version: 1,
    encrypted: false,
    mode: 'no-encryption',
    readonly: false,
  });
  await CapacitorSQLite.open({ database: DATABASE_NAME, readonly: false });

  const db = new CapacitorSqlExecutor(DATABASE_NAME);
  await db.exec('PRAGMA foreign_keys = ON;');
  await runMigrations(db, MIGRATIONS);
  return db;
}
