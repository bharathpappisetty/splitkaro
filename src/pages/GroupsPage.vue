<template>
  <q-page class="q-pa-md q-pb-xl">
    <h1 class="text-h5 text-weight-bold q-mb-md">Groups</h1>

    <div class="row items-center q-col-gutter-sm q-mb-md">
      <div class="col-12 col-sm-7">
        <q-input
          v-model="search"
          dense
          outlined
          clearable
          placeholder="Search groups"
          aria-label="Search groups by name"
        >
          <template #prepend><q-icon name="search" aria-hidden="true" /></template>
        </q-input>
      </div>
      <div class="col-12 col-sm-5">
        <q-btn-toggle
          v-model="filter"
          no-caps
          unelevated
          spread
          toggle-color="primary"
          toggle-text-color="white"
          class="sk-touch"
          :options="filterOptions"
          aria-label="Filter groups by status"
        />
      </div>
    </div>

    <div v-if="!groups.loaded" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading groups" />
    </div>

    <template v-else-if="visibleGroups.length > 0">
      <GroupCard
        v-for="group in visibleGroups"
        :key="group.id"
        :group="group"
        :member-count="groups.memberCounts[group.id] ?? 0"
      />
    </template>

    <EmptyState
      v-else
      icon="group"
      :title="groups.groups.length === 0 ? 'No groups yet' : 'No matching groups'"
      :message="
        groups.groups.length === 0
          ? 'Create a group to start splitting shared expenses.'
          : 'Try a different search or filter.'
      "
    />

    <q-page-sticky position="bottom-right" :offset="[16, 16]">
      <q-btn fab icon="add" color="primary" aria-label="Create group" :to="{ name: 'group-new' }" />
    </q-page-sticky>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import EmptyState from '@/components/common/EmptyState.vue';
import GroupCard from '@/components/groups/GroupCard.vue';
import { useGroupsStore } from '@/stores/groups.store';

type Filter = 'active' | 'archived' | 'all';

const groups = useGroupsStore();
const search = ref('');
const filter = ref<Filter>('active');

const filterOptions = [
  { label: 'Active', value: 'active' },
  { label: 'Archived', value: 'archived' },
  { label: 'All', value: 'all' },
];

const visibleGroups = computed(() => {
  const term = search.value.trim().toLowerCase();
  return groups.groups.filter((group) => {
    if (filter.value !== 'all' && group.status !== filter.value) return false;
    return term === '' || group.name.toLowerCase().includes(term);
  });
});

onMounted(() => {
  void groups.load();
});
</script>
