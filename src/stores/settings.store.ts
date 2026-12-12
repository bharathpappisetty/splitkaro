import { defineStore } from 'pinia';
import { ref } from 'vue';
import { Dark } from 'quasar';
import {
  loadThemePreference,
  saveThemePreference,
  toQuasarDarkMode,
  type ThemePreference,
} from '@/utils/theme-preference';

function browserStorage() {
  return window.localStorage;
}

export const useSettingsStore = defineStore('settings', () => {
  const themePreference = ref<ThemePreference>(loadThemePreference(browserStorage()));

  function applyTheme(): void {
    Dark.set(toQuasarDarkMode(themePreference.value));
  }

  function setThemePreference(preference: ThemePreference): void {
    themePreference.value = preference;
    saveThemePreference(browserStorage(), preference);
    applyTheme();
  }

  return { themePreference, applyTheme, setThemePreference };
});
