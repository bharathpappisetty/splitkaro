<template>
  <q-page class="q-pa-md">
    <h1 class="text-h5 text-weight-bold q-mb-md">Settings</h1>

    <section class="sk-card q-pa-md q-mb-md" aria-labelledby="theme-heading">
      <h2 id="theme-heading" class="text-subtitle1 text-weight-medium q-mb-sm">Theme</h2>
      <q-btn-toggle
        :model-value="settings.themePreference"
        no-caps
        unelevated
        spread
        toggle-color="primary"
        toggle-text-color="white"
        class="sk-touch"
        :options="themeOptions"
        aria-label="Theme"
        @update:model-value="onThemeChange"
      />
      <p class="text-body2 sk-muted q-mt-sm q-mb-none">
        System follows your device's light or dark setting.
      </p>
    </section>

    <section class="sk-card q-pa-md q-mb-md" aria-labelledby="data-heading">
      <h2 id="data-heading" class="text-subtitle1 text-weight-medium q-mb-sm">Data</h2>
      <q-btn
        outline
        no-caps
        color="primary"
        class="sk-touch"
        icon="backup"
        label="Backup and restore"
        :to="{ name: 'backup' }"
      />
    </section>

    <section class="sk-card q-pa-md" aria-labelledby="privacy-heading">
      <h2 id="privacy-heading" class="text-subtitle1 text-weight-medium q-mb-sm">Privacy</h2>
      <p class="text-body2 sk-muted q-mb-none">
        bbnsplit needs no account or internet connection. Your groups and expenses are stored only
        on this device.
      </p>
    </section>
  </q-page>
</template>

<script setup lang="ts">
import { useSettingsStore } from '@/stores/settings.store';
import type { ThemePreference } from '@/utils/theme-preference';

const settings = useSettingsStore();

const themeOptions = [
  { label: 'System', value: 'system' },
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
];

function onThemeChange(value: ThemePreference | null) {
  if (value) {
    settings.setThemePreference(value);
  }
}
</script>

<style scoped>
.sk-card {
  background: var(--sk-surface);
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius-card);
}

.sk-muted {
  color: var(--sk-text-muted);
}
</style>
