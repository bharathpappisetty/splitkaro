<template>
  <q-page class="q-pa-md">
    <h1 class="text-h5 text-weight-bold q-mb-xs">Dashboard</h1>
    <p class="sk-muted q-mb-lg">{{ activeSummary }}</p>

    <div v-if="!groups.loaded" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading" />
    </div>

    <template v-else-if="activeGroups.length > 0">
      <GroupCard
        v-for="group in activeGroups"
        :key="group.id"
        :group="group"
        :member-count="groups.memberCounts[group.id] ?? 0"
      />
      <q-btn
        class="q-mt-sm sk-touch"
        flat
        no-caps
        color="primary"
        label="All groups"
        :to="{ name: 'groups' }"
      />
    </template>

    <EmptyState
      v-else
      icon="account_balance_wallet"
      title="No groups yet"
      message="Create a group to start recording shared expenses. Everything stays on this device."
    >
      <q-btn
        unelevated
        no-caps
        color="primary"
        class="sk-touch"
        label="Create group"
        :to="{ name: 'group-new' }"
      />
    </EmptyState>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import EmptyState from '@/components/common/EmptyState.vue';
import GroupCard from '@/components/groups/GroupCard.vue';
import { useGroupsStore } from '@/stores/groups.store';

const groups = useGroupsStore();

const activeGroups = computed(() =>
  groups.groups.filter((group) => group.status === 'active').slice(0, 5),
);

const activeSummary = computed(() => {
  const count = groups.groups.filter((group) => group.status === 'active').length;
  if (!groups.loaded) return 'Loading your groups…';
  return count === 1 ? '1 active group' : `${count} active groups`;
});

onMounted(() => {
  void groups.load();
});
</script>

<style scoped>
.sk-muted {
  color: var(--sk-text-muted);
}
</style>
