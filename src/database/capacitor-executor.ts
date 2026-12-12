import { CapacitorSQLite } from '@capacitor-community/sqlite';
import type { SqlExecutor, SqlValue } from './sql-executor';

/**
 * SqlExecutor backed by @capacitor-community/sqlite.
 *
 * All operations on one connection are serialised through a queue, so a transaction can never
 * interleave with another write. Inside a transaction, the scope passed to `work` bypasses the
 * queue (otherwise it would wait on itself).
 */
export class CapacitorSqlExecutor implements SqlExecutor {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly database: string) {}

  query<T = Record<string, unknown>>(sql: string, params: readonly SqlValue[] = []): Promise<T[]> {
    return this.enqueue(() => this.rawQuery<T>(sql, params));
  }

  run(sql: string, params: readonly SqlValue[] = []): Promise<void> {
    return this.enqueue(() => this.rawRun(sql, params));
  }

  exec(sql: string): Promise<void> {
    return this.enqueue(() => this.rawExec(sql));
  }

  transaction<T>(work: (tx: SqlExecutor) => Promise<T>): Promise<T> {
    return this.enqueue(async () => {
      await CapacitorSQLite.beginTransaction({ database: this.database });
      try {
        const result = await work(this.transactionScope());
        await CapacitorSQLite.commitTransaction({ database: this.database });
        return result;
      } catch (error) {
        await CapacitorSQLite.rollbackTransaction({ database: this.database });
        throw error;
      }
    });
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work, work);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async rawQuery<T>(sql: string, params: readonly SqlValue[]): Promise<T[]> {
    const result = await CapacitorSQLite.query({
      database: this.database,
      statement: sql,
      values: [...params],
    });
    return (result.values ?? []) as T[];
  }

  private async rawRun(sql: string, params: readonly SqlValue[]): Promise<void> {
    await CapacitorSQLite.run({
      database: this.database,
      statement: sql,
      values: [...params],
      transaction: false,
    });
  }

  private async rawExec(sql: string): Promise<void> {
    await CapacitorSQLite.execute({
      database: this.database,
      statements: sql,
      transaction: false,
    });
  }

  private transactionScope(): SqlExecutor {
    const scope: SqlExecutor = {
      query: (sql, params = []) => this.rawQuery(sql, params),
      run: (sql, params = []) => this.rawRun(sql, params),
      exec: (sql) => this.rawExec(sql),
      // Already inside the outer transaction: nested work joins it instead of beginning another.
      transaction: <T>(work: (tx: SqlExecutor) => Promise<T>) => work(scope),
    };
    return scope;
  }
}
