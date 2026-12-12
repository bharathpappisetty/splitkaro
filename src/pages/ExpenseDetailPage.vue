<template>
  <q-page class="q-pa-md">
    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading expense" />
    </div>

    <template v-else-if="detail && group">
      <div class="row items-center no-wrap q-mb-xs">
        <h1 class="text-h5 text-weight-bold col ellipsis">{{ detail.expense.description }}</h1>
        <q-badge v-if="deleted" color="grey-7" label="Deleted" class="q-ml-sm" />
      </div>
      <div class="sk-amount text-h6 text-weight-bold q-mb-md">{{ currency }} {{ amount }}</div>

      <q-banner v-if="deleted" rounded class="sk-banner q-mb-md" role="status">
        This expense is deleted. It doesn't affect balances until you restore it.
      </q-banner>

      <section class="sk-card q-pa-md q-mb-md">
        <dl class="sk-facts">
          <dt>Date</dt>
          <dd>{{ detail.expense.expenseDate }}</dd>
          <dt>Category</dt>
          <dd>{{ categoryName ?? 'None' }}</dd>
          <dt>Split</dt>
          <dd>{{ splitLabel }}</dd>
          <template v-if="detail.expense.notes">
            <dt>Notes</dt>
            <dd>{{ detail.expense.notes }}</dd>
          </template>
        </dl>
      </section>

      <section class="sk-card q-pa-md q-mb-md" aria-labelledby="paid-heading">
        <h2 id="paid-heading" class="text-subtitle1 text-weight-medium q-mb-sm">Paid by</h2>
        <div
          v-for="payer in detail.payers"
          :key="payer.memberId"
          class="row justify-between q-py-xs"
        >
          <span>{{ nameOf(payer.memberId) }}</span>
          <span class="sk-amount">{{ currency }} {{ format(payer.amountMinor) }}</span>
        </div>
      </section>

      <section class="sk-card q-pa-md q-mb-md" aria-labelledby="split-heading">
        <h2 id="split-heading" class="text-subtitle1 text-weight-medium q-mb-sm">Split between</h2>
        <div
          v-for="split in detail.splits"
          :key="split.memberId"
          class="row justify-between q-py-xs"
        >
          <span>{{ nameOf(split.memberId) }}</span>
          <span class="sk-amount">{{ currency }} {{ format(split.amountMinor) }}</span>
        </div>
      </section>

      <div class="column q-gutter-sm">
        <q-btn
          v-if="!deleted && isActiveGroup"
          outline
          no-caps
          color="primary"
          class="sk-touch"
          icon="edit"
          label="Edit expense"
          :to="{ name: 'expense-edit', params: { groupId, expenseId } }"
        />
        <q-btn
          v-if="!deleted && isActiveGroup"
          flat
          no-caps
          color="negative"
          class="sk-touch"
          icon="delete"
          label="Delete expense"
          :loading="busy"
          @click="remove"
        />
        <q-btn
          v-if="deleted && isActiveGroup"
          unelevated
          no-caps
          color="primary"
          class="sk-touch"
          icon="restore"
          label="Restore expense"
          :loading="busy"
          @click="restore"
        />
      </div>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import type { GroupDetail } from '@/application/group-management';
import { formatMinorAmount, getCurrency, type CurrencyCode } from '@/domain';
import type { CategoryRow, ExpenseDetail } from '@/repositories/interfaces';
import { useExpensesStore } from '@/stores/expenses.store';
import { useGroupsStore } from '@/stores/groups.store';
import { confirmAction } from '@/utils/confirm';
import { userMessageOf } from '@/utils/form-errors';

const props = defineProps<{ groupId: string; expenseId: string }>();

const $q = useQuasar();
const router = useRouter();
const groups = useGroupsStore();
const expenses = useExpensesStore();

const detail = ref<ExpenseDetail | null>(null);
const group = ref<GroupDetail | null>(null);
const categories = ref<CategoryRow[]>([]);
const loading = ref(true);
const busy = ref(false);

const deleted = computed(() => detail.value?.expense.status === 'deleted');
const isActiveGroup = computed(() => group.value?.group.status === 'active');
const currency = computed<CurrencyCode>(
  () => getCurrency(group.value?.group.currencyCode ?? 'INR').code,
);
const amount = computed(() => (detail.value ? format(detail.value.expense.amountMinor) : ''));
const categoryName = computed(
  () => categories.value.find((c) => c.id === detail.value?.expense.categoryId)?.name ?? null,
);
const splitLabel = computed(() => {
  const method = detail.value?.expense.splitMethod;
  return { equal: 'Equal', percentage: 'Percentage', exact: 'Exact amounts', shares: 'Shares' }[
    method ?? 'equal'
  ];
});

function format(minor: bigint): string {
  return formatMinorAmount(minor, currency.value);
}

function nameOf(memberId: string): string {
  return group.value?.members.find((m) => m.id === memberId)?.name ?? 'Former member';
}

async function load() {
  loading.value = true;
  try {
    detail.value = await expenses.fetch(props.expenseId);
    group.value = await groups.fetchDetail(props.groupId);
    categories.value = await expenses.categories();
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
    await router.replace({ name: 'group-expenses', params: { groupId: props.groupId } });
  } finally {
    loading.value = false;
  }
}

async function remove() {
  const confirmed = await confirmAction({
    title: 'Delete this expense?',
    message:
      'It stops affecting balances, but stays in the group history. You can restore it later.',
    okLabel: 'Delete',
  });
  if (!confirmed) return;
  busy.value = true;
  try {
    await expenses.softDelete(props.expenseId);
    $q.notify({ message: 'Expense deleted', color: 'positive' });
    await load();
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    busy.value = false;
  }
}

async function restore() {
  busy.value = true;
  try {
    await expenses.restore(props.expenseId);
    $q.notify({ message: 'Expense restored', color: 'positive' });
    await load();
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    busy.value = false;
  }
}

onMounted(() => {
  void load();
});
</script>

<style scoped>
.sk-card {
  background: var(--sk-surface);
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius-card);
}

.sk-banner {
  background: var(--sk-surface-raised);
  border: 1px solid var(--sk-border);
}

.sk-facts {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 8px 16px;
  margin: 0;
}

.sk-facts dt {
  color: var(--sk-text-muted);
}

.sk-facts dd {
  margin: 0;
}
</style>
