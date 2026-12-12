<template>
  <q-page class="q-pa-md">
    <h1 class="text-h5 text-weight-bold q-mb-md">Activity</h1>
    <EmptyState
      icon="history"
      title="No activity yet"
      message="Changes to groups, expenses and settlements will appear here."
    />
  </q-page>
</template>

<script setup lang="ts">
import EmptyState from '@/components/common/EmptyState.vue';
</script>
