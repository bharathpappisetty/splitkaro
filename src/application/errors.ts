export type ApplicationErrorCode = 'VALIDATION' | 'NOT_FOUND' | 'ARCHIVED';

/** Errors a user can act on. `fieldErrors` maps form field names to messages. */
export class ApplicationError extends Error {
  readonly code: ApplicationErrorCode;
  readonly fieldErrors: Readonly<Record<string, string>>;

  constructor(
    code: ApplicationErrorCode,
    message: string,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApplicationError';
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}
