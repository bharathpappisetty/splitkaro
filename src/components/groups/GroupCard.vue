<template>
  <q-card
    flat
    bordered
    class="sk-card q-mb-md"
    :class="{ 'sk-card--archived': group.status === 'archived' }"
  >
    <q-item
      clickable
      :to="{ name: 'group-details', params: { groupId: group.id } }"
      class="sk-touch q-pa-md"
    >
      <q-item-section>
        <q-item-label class="text-subtitle1 text-weight-medium">{{ group.name }}</q-item-label>
        <q-item-label caption class="sk-muted">
          {{ group.currencyCode }} · {{ memberCount }}
          {{ memberCount === 1 ? 'member' : 'members' }}
        </q-item-label>
        <q-item-label v-if="position" caption class="sk-position">{{ position }}</q-item-label>
      </q-item-section>
      <q-item-section side>
        <q-badge
          :color="group.status === 'archived' ? 'grey-7' : 'primary'"
          :label="group.status === 'archived' ? 'Archived' : 'Active'"
        />
      </q-item-section>
    </q-item>
  </q-card>
</template>

<script setup lang="ts">
import type { GroupRecord } from '@/repositories/interfaces';

defineProps<{ group: GroupRecord; memberCount: number; position?: string | null }>();
</script>

<style scoped>
.sk-card {
  background: var(--sk-surface);
  border-color: var(--sk-border);
  border-radius: var(--sk-radius-card);
}

.sk-card--archived {
  opacity: 0.85;
}

.sk-muted {
  color: var(--sk-text-muted);
}
</style>
