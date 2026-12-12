export type DatabaseErrorCode =
  | 'UNSUPPORTED_PLATFORM'
  | 'OPEN_FAILED'
  | 'MIGRATION_FAILED'
  | 'SCHEMA_TOO_NEW'
  | 'INTEGER_OUT_OF_RANGE'
  | 'NOT_FOUND'
  | 'CONSTRAINT_VIOLATION';

export class DatabaseError extends Error {
  readonly code: DatabaseErrorCode;

  constructor(code: DatabaseErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DatabaseError';
    this.code = code;
  }
}
