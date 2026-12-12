import { ApplicationError } from '@/application/errors';
import { DomainError } from '@/domain';

/** Per-field messages from a validation failure, for inline display. */
export function fieldErrorsOf(error: unknown): Record<string, string> {
  return error instanceof ApplicationError ? { ...error.fieldErrors } : {};
}

/** A message safe to show to the user for any error thrown by the app. */
export function userMessageOf(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (error instanceof ApplicationError) return error.message;
  if (error instanceof DomainError) return error.message;
  return fallback;
}
