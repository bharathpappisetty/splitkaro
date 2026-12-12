<template>
  <q-page class="q-pa-md">
    <h1 class="text-h5 text-weight-bold q-mb-md">Activity</h1>

    <q-select
      v-model="groupFilter"
      outlined
      emit-value
      map-options
      :options="groupOptions"
      label="Group"
      class="q-mb-md"
      @update:model-value="load"
    />

    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading activity" />
    </div>

    <EmptyState
      v-else-if="sections.length === 0"
      icon="history"
      title="No activity yet"
      message="Changes to groups, members, expenses, payments and backups will appear here."
    />

    <template v-else>
      <section v-for="section in sections" :key="section.date" class="q-mb-md">
        <h2 class="text-subtitle2 text-weight-medium sk-muted q-mb-xs">{{ section.date }}</h2>
        <q-list class="sk-card">
          <q-item v-for="entry in section.entries" :key="entry.id">
            <q-item-section avatar>
              <q-icon
                :name="iconFor(entry.eventType)"
                color="primary"
                :aria-label="entry.eventType"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ entry.summary }}</q-item-label>
              <q-item-label caption class="sk-muted">
                {{ timeOf(entry.createdAt) }}
                <template v-if="groupName(entry.groupId)">
                  · {{ groupName(entry.groupId) }}</template
                >
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </section>
      <p class="sk-muted text-caption">Showing the latest 200 entries.</p>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useQuasar } from 'quasar';
import type { ActivityRow } from '@/repositories/interfaces';
import EmptyState from '@/components/common/EmptyState.vue';
import { useActivityStore } from '@/stores/activity.store';
import { useGroupsStore } from '@/stores/groups.store';
import { userMessageOf } from '@/utils/form-errors';

const $q = useQuasar();
const activity = useActivityStore();
const groups = useGroupsStore();

const entries = ref<ActivityRow[]>([]);
const loading = ref(true);
const groupFilter = ref<string | null>(null);

const groupOptions = computed(() => [
  { label: 'All groups', value: null },
  ...groups.groups.map((g) => ({ label: g.name, value: g.id })),
]);

const sections = computed(() => {
  const byDate = new Map<string, ActivityRow[]>();
  for (const entry of entries.value) {
    const date = dateOf(entry.createdAt);
    byDate.set(date, [...(byDate.get(date) ?? []), entry]);
  }
  return [...byDate.entries()].map(([date, items]) => ({ date, entries: items }));
});

function dateOf(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function groupName(groupId: string | null): string | null {
  if (!groupId || groupFilter.value) return null;
  return groups.groups.find((g) => g.id === groupId)?.name ?? null;
}

function iconFor(eventType: string): string {
  const kind = eventType.split('.')[0];
  const icons: Record<string, string> = {
    group: 'folder',
    member: 'person',
    expense: 'receipt_long',
    settlement: 'payments',
    backup: 'backup',
  };
  return icons[kind ?? ''] ?? 'history';
}

async function load() {
  loading.value = true;
  try {
    entries.value = await activity.recent(groupFilter.value);
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await groups.load();
  await load();
});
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
