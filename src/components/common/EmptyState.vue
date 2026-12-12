<template>
  <div class="sk-empty column items-center text-center q-pa-xl">
    <q-icon :name="icon" size="48px" color="primary" aria-hidden="true" />
    <div class="text-h6 q-mt-md">{{ title }}</div>
    <div class="text-body2 sk-empty__message q-mt-sm">{{ message }}</div>
    <div v-if="$slots.default" class="q-mt-lg">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  icon: string;
  title: string;
  message: string;
}>();
</script>

<style scoped>
.sk-empty__message {
  color: var(--sk-text-muted);
  max-width: 320px;
}
</style>
