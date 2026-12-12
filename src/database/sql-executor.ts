export type SqlValue = string | number | null;

/**
 * Minimal SQL access used by repositories. Implemented by the Capacitor SQLite adapter
 * on device, and can be implemented by another driver later without touching repositories.
 */
export interface SqlExecutor {
  query<T = Record<string, unknown>>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  run(sql: string, params?: readonly SqlValue[]): Promise<void>;
  /** Executes one or more SQL statements separated by semicolons. No parameters. */
  exec(sql: string): Promise<void>;
  /**
   * Runs `work` inside a single transaction. Commits when `work` resolves, rolls back when it
   * throws. Nested transactions are not supported.
   */
  transaction<T>(work: (tx: SqlExecutor) => Promise<T>): Promise<T>;
}
