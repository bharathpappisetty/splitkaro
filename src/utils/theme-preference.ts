/**
 * Theme preference handling. Pure functions so they can be unit-tested without a DOM.
 *
 * Persistence note: V1 stores the preference in localStorage until the SQLite
 * app_settings table exists (Phase 3). The storage shape is kept behind this module
 * so only this file changes at that point.
 */

export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'splitkaro.theme';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

/** Minimal storage contract so tests can inject an in-memory implementation. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);
}

/** Reads the stored preference; anything unrecognised falls back to 'system'. */
export function loadThemePreference(storage: KeyValueStorage): ThemePreference {
  const raw = storage.getItem(THEME_STORAGE_KEY);
  return isThemePreference(raw) ? raw : 'system';
}

export function saveThemePreference(storage: KeyValueStorage, preference: ThemePreference): void {
  storage.setItem(THEME_STORAGE_KEY, preference);
}

/** Maps our preference onto the value Quasar's Dark plugin expects. */
export function toQuasarDarkMode(preference: ThemePreference): boolean | 'auto' {
  switch (preference) {
    case 'dark':
      return true;
    case 'light':
      return false;
    case 'system':
      return 'auto';
  }
}
