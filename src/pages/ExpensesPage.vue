<template>
  <q-page class="q-pa-md q-pb-xl">
    <div class="row items-center no-wrap q-mb-md">
      <q-btn
        flat
        round
        icon="arrow_back"
        aria-label="Back to group"
        class="q-mr-xs"
        :to="{ name: 'group-details', params: { groupId } }"
      />
      <h1 class="text-h5 text-weight-bold col ellipsis">Expenses</h1>
    </div>

    <q-btn-toggle
      v-model="filter"
      no-caps
      unelevated
      spread
      toggle-color="primary"
      toggle-text-color="white"
      class="sk-touch q-mb-md"
      :options="filterOptions"
      aria-label="Show active or deleted expenses"
      @update:model-value="reload"
    />

    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading expenses" />
    </div>

    <template v-else-if="visible.length > 0">
      <ExpenseListItem
        v-for="detail in visible"
        :key="detail.expense.id"
        :detail="detail"
        :currency="currency"
        :member-names="memberNames"
        :category-name="categoryName(detail.expense.categoryId)"
        :to="{ name: 'expense-details', params: { groupId, expenseId: detail.expense.id } }"
      />
    </template>

    <EmptyState
      v-else
      icon="receipt_long"
      :title="filter === 'deleted' ? 'No deleted expenses' : 'No expenses yet'"
      :message="
        filter === 'deleted'
          ? 'Deleted expenses appear here and can be restored.'
          : 'Add the first shared expense for this group.'
      "
    />

    <q-page-sticky
      v-if="isActive && filter === 'active'"
      position="bottom-right"
      :offset="[16, 16]"
    >
      <q-btn
        fab
        icon="add"
        color="primary"
        aria-label="Add expense"
        :to="{ name: 'expense-new', params: { groupId } }"
      />
    </q-page-sticky>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import type { GroupDetail } from '@/application/group-management';
import EmptyState from '@/components/common/EmptyState.vue';
import ExpenseListItem from '@/components/expenses/ExpenseListItem.vue';
import { getCurrency, type CurrencyCode } from '@/domain';
import type { CategoryRow, ExpenseDetail } from '@/repositories/interfaces';
import { useExpensesStore } from '@/stores/expenses.store';
import { useGroupsStore } from '@/stores/groups.store';
import { userMessageOf } from '@/utils/form-errors';

const props = defineProps<{ groupId: string }>();

const $q = useQuasar();
const router = useRouter();
const groups = useGroupsStore();
const expenses = useExpensesStore();

const detail = ref<GroupDetail | null>(null);
const categories = ref<CategoryRow[]>([]);
const loading = ref(true);
const filter = ref<'active' | 'deleted'>('active');

const filterOptions = [
  { label: 'Active', value: 'active' },
  { label: 'Deleted', value: 'deleted' },
];

const currency = computed<CurrencyCode>(
  () => getCurrency(detail.value?.group.currencyCode ?? 'INR').code,
);
const isActive = computed(() => detail.value?.group.status === 'active');
const memberNames = computed(() =>
  Object.fromEntries((detail.value?.members ?? []).map((m) => [m.id, m.name])),
);
const visible = computed<ExpenseDetail[]>(() => expenses.expenses);

function categoryName(id: string | null): string | null {
  return categories.value.find((c) => c.id === id)?.name ?? null;
}

async function reload() {
  loading.value = true;
  try {
    await expenses.loadForGroup(props.groupId, { includeDeleted: filter.value === 'deleted' });
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  try {
    detail.value = await groups.fetchDetail(props.groupId);
    categories.value = await expenses.categories();
    await reload();
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
    await router.replace({ name: 'groups' });
  }
});
</script>
