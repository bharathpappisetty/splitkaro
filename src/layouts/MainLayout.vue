<template>
  <q-layout view="hHh lpR fFf">
    <q-header class="sk-header" bordered>
      <q-toolbar class="sk-touch">
        <q-toolbar-title class="text-weight-bold">SplitKaro</q-toolbar-title>
        <q-btn
          flat
          round
          icon="settings"
          aria-label="Settings"
          :to="{ name: 'settings' }"
          class="sk-touch"
        />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>

    <q-footer class="sk-footer" bordered>
      <q-tabs
        :model-value="activeTab"
        no-caps
        dense
        align="justify"
        active-color="primary"
        indicator-color="primary"
        class="text-color-muted"
        aria-label="Main navigation"
      >
        <q-route-tab
          v-for="item in navItems"
          :key="item.name"
          :name="item.name"
          :to="{ name: item.name }"
          :icon="item.icon"
          :label="item.label"
          class="sk-touch"
        />
      </q-tabs>
    </q-footer>
  </q-layout>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

// Primary destinations from the UX spec (section 3.1). Reports is added when implemented (P1).
const navItems = [
  { name: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { name: 'groups', label: 'Groups', icon: 'group' },
  { name: 'activity', label: 'Activity', icon: 'history' },
] as const;

const route = useRoute();
const activeTab = computed(() => String(route.name ?? ''));
</script>

<style scoped>
.sk-header,
.sk-footer {
  background: var(--sk-surface);
  color: var(--sk-text);
  border-color: var(--sk-border);
}

.text-color-muted {
  color: var(--sk-text-muted);
}
</style>
