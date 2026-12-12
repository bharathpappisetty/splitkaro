<template>
  <section class="sk-card q-pa-md" aria-label="Split preview">
    <div class="text-subtitle2 text-weight-medium q-mb-sm">Split preview</div>

    <p v-if="error" role="alert" class="sk-error q-mb-none">{{ error }}</p>

    <template v-else-if="allocations.length > 0">
      <div v-for="row in allocations" :key="row.memberId" class="row justify-between q-py-xs">
        <span>{{ names[row.memberId] ?? 'Former member' }}</span>
        <span class="sk-amount">{{ currency }} {{ format(row.amountMinor) }}</span>
      </div>
      <q-separator class="q-my-sm" />
      <div class="row justify-between text-weight-bold">
        <span>Total allocated</span>
        <span class="sk-amount">{{ currency }} {{ format(allocated) }}</span>
      </div>
      <div class="row justify-between sk-muted">
        <span>Remaining</span>
        <span class="sk-amount">{{ currency }} {{ format(remaining) }}</span>
      </div>
    </template>

    <p v-else class="sk-muted q-mb-none">
      Enter an amount and choose participants to see the split.
    </p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { formatMinorAmount, type CurrencyCode } from '@/domain';

interface AllocationRow {
  memberId: string;
  amountMinor: bigint;
}

const props = defineProps<{
  allocations: AllocationRow[];
  totalMinor: bigint | null;
  currency: CurrencyCode;
  names: Record<string, string>;
  error: string | null;
}>();

const allocated = computed(() => props.allocations.reduce((sum, row) => sum + row.amountMinor, 0n));
const remaining = computed(() => (props.totalMinor ?? 0n) - allocated.value);

function format(minor: bigint): string {
  return formatMinorAmount(minor, props.currency);
}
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

.sk-error {
  color: var(--sk-negative);
}
</style>
