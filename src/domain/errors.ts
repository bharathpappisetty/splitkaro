/** Machine-readable reasons for rejecting a financial operation. */
export type DomainErrorCode =
  | 'INVALID_AMOUNT'
  | 'INVALID_DECIMAL'
  | 'UNKNOWN_CURRENCY'
  | 'INVALID_SPLIT'
  | 'INVALID_PAYERS'
  | 'INVALID_SETTLEMENT'
  | 'MEMBER_NOT_IN_GROUP'
  | 'INVALID_INPUT'
  | 'GROUP_MISMATCH'
  | 'BALANCE_INTEGRITY';

export class DomainError extends Error {
  readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
  }
}
