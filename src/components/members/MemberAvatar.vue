<template>
  <div
    class="sk-avatar row flex-center text-weight-bold"
    :class="{ 'sk-avatar--inactive': inactive }"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.4}px` }"
    aria-hidden="true"
  >
    {{ initials }}
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{ name: string; size?: number; inactive?: boolean }>(), {
  size: 40,
  inactive: false,
});

const initials = computed(() => {
  const parts = props.name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '?';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
});
</script>

<style scoped>
.sk-avatar {
  border-radius: 50%;
  background: var(--sk-primary);
  color: var(--sk-on-primary);
  flex-shrink: 0;
}

.sk-avatar--inactive {
  opacity: 0.5;
}
</style>
