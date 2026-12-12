/** Stable record identifier (UUID v4). */
export function newId(): string {
  return crypto.randomUUID();
}

/** Current time as ISO-8601 UTC text, the storage format for all timestamps. */
export function nowIso(): string {
  return new Date().toISOString();
}
