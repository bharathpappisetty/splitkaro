<template>
  <q-page class="q-pa-md">
    <h1 class="text-h5 text-weight-bold q-mb-md">Dashboard</h1>
    <EmptyState
      icon="account_balance_wallet"
      title="No groups yet"
      message="Create a group to start recording shared expenses. Everything stays on this device."
    />
  </q-page>
</template>

<script setup lang="ts">
import EmptyState from '@/components/common/EmptyState.vue';
</script>
