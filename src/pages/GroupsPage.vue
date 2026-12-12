<template>
  <q-page class="q-pa-md">
    <h1 class="text-h5 text-weight-bold q-mb-md">Groups</h1>
    <EmptyState
      icon="group"
      title="No groups yet"
      message="Groups hold the members and expenses you want to split."
    />
  </q-page>
</template>

<script setup lang="ts">
import EmptyState from '@/components/common/EmptyState.vue';
</script>
