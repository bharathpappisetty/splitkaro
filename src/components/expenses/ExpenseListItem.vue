<template>
  <q-item clickable :to="to" class="sk-item" :class="{ 'sk-item--deleted': deleted }">
    <q-item-section>
      <q-item-label class="text-weight-medium">
        {{ detail.expense.description }}
        <q-badge v-if="deleted" color="grey-7" label="Deleted" class="q-ml-xs" />
      </q-item-label>
      <q-item-label caption class="sk-muted">
        {{ detail.expense.expenseDate }}<span v-if="categoryName"> · {{ categoryName }}</span>
      </q-item-label>
      <q-item-label caption class="sk-muted">Paid by {{ payerSummary }}</q-item-label>
    </q-item-section>
    <q-item-section side top>
      <div class="sk-amount text-weight-bold">{{ currency }} {{ amount }}</div>
    </q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { formatMinorAmount, type CurrencyCode } from '@/domain';
import type { ExpenseDetail } from '@/repositories/interfaces';

const props = defineProps<{
  detail: ExpenseDetail;
  currency: CurrencyCode;
  memberNames: Record<string, string>;
  categoryName: string | null;
  to: { name: string; params: Record<string, string> };
}>();

const deleted = computed(() => props.detail.expense.status === 'deleted');
const amount = computed(() => formatMinorAmount(props.detail.expense.amountMinor, props.currency));
const payerSummary = computed(() =>
  props.detail.payers.map((p) => props.memberNames[p.memberId] ?? 'Former member').join(', '),
);
</script>

<style scoped>
.sk-item {
  background: var(--sk-surface);
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius-card);
  margin-bottom: 8px;
}

.sk-item--deleted {
  opacity: 0.6;
}

.sk-muted {
  color: var(--sk-text-muted);
}
</style>
