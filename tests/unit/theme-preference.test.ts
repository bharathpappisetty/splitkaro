import { describe, expect, it } from 'vitest';
import {
  THEME_STORAGE_KEY,
  isThemePreference,
  loadThemePreference,
  saveThemePreference,
  toQuasarDarkMode,
  type KeyValueStorage,
} from '@/utils/theme-preference';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe('theme preference', () => {
  it('defaults to system when nothing is stored', () => {
    expect(loadThemePreference(memoryStorage())).toBe('system');
  });

  it('falls back to system for unrecognised stored values', () => {
    expect(loadThemePreference(memoryStorage({ [THEME_STORAGE_KEY]: 'sepia' }))).toBe('system');
  });

  it('round-trips each valid preference through storage', () => {
    const storage = memoryStorage();
    for (const preference of ['light', 'dark', 'system'] as const) {
      saveThemePreference(storage, preference);
      expect(loadThemePreference(storage)).toBe(preference);
    }
  });

  it('recognises only the three supported values', () => {
    expect(isThemePreference('light')).toBe(true);
    expect(isThemePreference('dark')).toBe(true);
    expect(isThemePreference('system')).toBe(true);
    expect(isThemePreference('auto')).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });

  it('maps preferences onto Quasar Dark plugin values', () => {
    expect(toQuasarDarkMode('dark')).toBe(true);
    expect(toQuasarDarkMode('light')).toBe(false);
    expect(toQuasarDarkMode('system')).toBe('auto');
  });
});
