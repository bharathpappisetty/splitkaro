<template>
  <q-page class="q-pa-md q-pb-xl">
    <h1 class="text-h5 text-weight-bold q-mb-md">{{ isEdit ? 'Edit expense' : 'New expense' }}</h1>

    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading expense form" />
    </div>

    <q-form v-else novalidate @submit.prevent="submit">
      <!-- Amount first: the split and payer checks depend on it. -->
      <section class="sk-card q-pa-md q-mb-md">
        <q-input
          v-model="form.amount"
          outlined
          inputmode="decimal"
          :label="`Amount (${currency})`"
          :error="!!errors.amount"
          :error-message="errors.amount"
          autofocus
        />
        <q-input
          v-model="form.description"
          outlined
          label="Description"
          maxlength="120"
          class="q-mt-md"
          :error="!!errors.description"
          :error-message="errors.description"
        />
        <div class="row q-col-gutter-md q-mt-xs">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="form.categoryId"
              outlined
              clearable
              emit-value
              map-options
              :options="categoryOptions"
              label="Category (optional)"
              :error="!!errors.categoryId"
              :error-message="errors.categoryId"
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model="form.expenseDate"
              outlined
              type="date"
              label="Date"
              :error="!!errors.expenseDate"
              :error-message="errors.expenseDate"
            />
          </div>
        </div>
      </section>

      <!-- Payers -->
      <section class="sk-card q-pa-md q-mb-md" aria-labelledby="payers-heading">
        <h2 id="payers-heading" class="text-subtitle1 text-weight-medium q-mb-sm">Paid by</h2>
        <div
          v-for="(payer, index) in payers"
          :key="index"
          class="row q-col-gutter-sm items-start q-mb-sm"
        >
          <div class="col-7">
            <q-select
              v-model="payer.memberId"
              outlined
              emit-value
              map-options
              :options="memberOptions"
              :aria-label="`Payer ${index + 1}`"
              label="Who paid"
            />
          </div>
          <div class="col-4">
            <q-input v-model="payer.amount" outlined inputmode="decimal" :label="currency" />
          </div>
          <div class="col-1 row justify-center">
            <q-btn
              flat
              round
              icon="close"
              :aria-label="`Remove payer ${index + 1}`"
              :disable="payers.length === 1"
              @click="removePayer(index)"
            />
          </div>
        </div>
        <q-btn
          flat
          no-caps
          color="primary"
          icon="add"
          label="Add another payer"
          class="sk-touch"
          @click="addPayer"
        />

        <div class="row justify-between q-mt-sm sk-muted">
          <span>Total paid</span>
          <span class="sk-amount">{{ currency }} {{ formatMinor(paidMinor) }}</span>
        </div>
        <div
          v-if="remainingPayment !== null"
          class="row justify-between"
          :class="{ 'sk-error': remainingPayment !== 0n }"
        >
          <span>{{
            remainingPayment === 0n
              ? 'Payments match the amount'
              : remainingPayment > 0n
                ? 'Still to assign'
                : 'Over the amount'
          }}</span>
          <span class="sk-amount"
            >{{ currency }}
            {{ formatMinor(remainingPayment < 0n ? -remainingPayment : remainingPayment) }}</span
          >
        </div>
        <p v-if="errors.payers" role="alert" class="sk-error q-mb-none q-mt-sm">
          {{ errors.payers }}
        </p>
      </section>

      <!-- Split -->
      <section class="sk-card q-pa-md q-mb-md" aria-labelledby="split-heading">
        <h2 id="split-heading" class="text-subtitle1 text-weight-medium q-mb-sm">Split</h2>
        <q-btn-toggle
          v-model="form.splitMethod"
          no-caps
          unelevated
          spread
          toggle-color="primary"
          toggle-text-color="white"
          class="sk-touch q-mb-md"
          :options="splitOptions"
          aria-label="Split method"
        />

        <p v-if="errors.participants" role="alert" class="sk-error">{{ errors.participants }}</p>

        <div
          v-for="row in participants"
          :key="row.memberId"
          class="row items-center no-wrap q-mb-xs"
        >
          <q-checkbox v-model="row.selected" :label="nameOf(row.memberId)" class="col sk-touch" />
          <q-input
            v-if="row.selected && form.splitMethod !== 'equal'"
            v-model="row.value"
            dense
            outlined
            inputmode="decimal"
            :label="valueLabel"
            :aria-label="`${valueLabel} for ${nameOf(row.memberId)}`"
            style="width: 140px"
          />
        </div>
      </section>

      <AllocationPreview
        class="q-mb-md"
        :allocations="previewAllocations"
        :total-minor="totalMinor"
        :currency="currency"
        :names="memberNames"
        :error="previewError"
      />

      <section class="sk-card q-pa-md q-mb-md">
        <q-input
          v-model="form.notes"
          outlined
          type="textarea"
          autogrow
          label="Notes (optional)"
          maxlength="500"
          :error="!!errors.notes"
          :error-message="errors.notes"
        />
      </section>

      <div class="row q-gutter-sm justify-end">
        <q-btn flat no-caps label="Cancel" class="sk-touch" :to="cancelTo" />
        <q-btn
          type="submit"
          unelevated
          no-caps
          color="primary"
          class="sk-touch"
          :label="isEdit ? 'Save changes' : 'Save expense'"
          :disable="!canSave"
          :loading="saving"
        />
      </div>
    </q-form>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import {
  previewSplit,
  type ExpenseInput,
  type ParticipantRowInput,
  type PayerRowInput,
} from '@/application/expense-management';
import type { GroupDetail } from '@/application/group-management';
import AllocationPreview from '@/components/expenses/AllocationPreview.vue';
import {
  formatMinorAmount,
  getCurrency,
  parseMoneyToMinor,
  type CurrencyCode,
  type SplitMethod,
} from '@/domain';
import type { CategoryRow } from '@/repositories/interfaces';
import { useExpensesStore } from '@/stores/expenses.store';
import { useGroupsStore } from '@/stores/groups.store';
import { fieldErrorsOf, userMessageOf } from '@/utils/form-errors';

const props = defineProps<{ groupId: string; expenseId?: string }>();

const $q = useQuasar();
const router = useRouter();
const groups = useGroupsStore();
const expenses = useExpensesStore();

const isEdit = computed(() => Boolean(props.expenseId));
const cancelTo = computed(() =>
  props.expenseId
    ? { name: 'expense-details', params: { groupId: props.groupId, expenseId: props.expenseId } }
    : { name: 'group-expenses', params: { groupId: props.groupId } },
);

const loading = ref(true);
const saving = ref(false);
const group = ref<GroupDetail | null>(null);
const categories = ref<CategoryRow[]>([]);
const errors = reactive<Record<string, string>>({});

interface ExpenseFormState {
  amount: string;
  description: string;
  categoryId: string | null;
  expenseDate: string;
  notes: string;
  splitMethod: SplitMethod;
}

const form = reactive<ExpenseFormState>({
  amount: '',
  description: '',
  categoryId: null,
  expenseDate: today(),
  notes: '',
  splitMethod: 'equal',
});

interface PayerForm {
  memberId: string;
  amount: string;
}
interface ParticipantForm {
  memberId: string;
  selected: boolean;
  value: string;
}
const payers = ref<PayerForm[]>([]);
const participants = ref<ParticipantForm[]>([]);

const currency = computed<CurrencyCode>(
  () => getCurrency(group.value?.group.currencyCode ?? 'INR').code,
);

const memberNames = computed(() =>
  Object.fromEntries((group.value?.members ?? []).map((m) => [m.id, m.name])),
);
function nameOf(memberId: string): string {
  return memberNames.value[memberId] ?? 'Former member';
}

/** Active members, plus anyone already referenced by this expense, so editing never hides a row. */
const memberOptions = computed(() => {
  const referenced = new Set([
    ...payers.value.map((p) => p.memberId),
    ...participants.value.map((p) => p.memberId),
  ]);
  return (group.value?.members ?? [])
    .filter((m) => m.status === 'active' || referenced.has(m.id))
    .map((m) => ({ label: m.status === 'active' ? m.name : `${m.name} (inactive)`, value: m.id }));
});

const categoryOptions = computed(() =>
  categories.value.map((c) => ({ label: c.name, value: c.id })),
);

const splitOptions = [
  { label: 'Equal', value: 'equal' },
  { label: 'Percent', value: 'percentage' },
  { label: 'Amount', value: 'exact' },
  { label: 'Shares', value: 'shares' },
];

const valueLabel = computed(
  () => ({ percentage: 'Percent', exact: 'Amount', shares: 'Shares', equal: '' })[form.splitMethod],
);

const selectedParticipants = computed<ParticipantRowInput[]>(() =>
  participants.value
    .filter((p) => p.selected)
    .map((p) => ({ memberId: p.memberId, value: p.value })),
);

const totalMinor = computed(() => {
  try {
    return parseMoneyToMinor(form.amount, currency.value);
  } catch {
    return null;
  }
});

const preview = computed(() =>
  previewSplit(form.amount, currency.value, form.splitMethod, selectedParticipants.value),
);
const previewAllocations = computed(() => (preview.value.ok ? preview.value.allocations : []));
const previewError = computed(() => (preview.value.ok ? null : preview.value.message));

const paymentsValid = computed(() =>
  payers.value.every((p) => {
    try {
      parseMoneyToMinor(p.amount, currency.value);
      return p.memberId !== '';
    } catch {
      return false;
    }
  }),
);

const paidMinor = computed(() =>
  payers.value.reduce((sum, p) => {
    try {
      return sum + parseMoneyToMinor(p.amount, currency.value);
    } catch {
      return sum;
    }
  }, 0n),
);

const remainingPayment = computed(() =>
  totalMinor.value === null ? null : totalMinor.value - paidMinor.value,
);

const canSave = computed(
  () =>
    form.description.trim() !== '' &&
    preview.value.ok &&
    paymentsValid.value &&
    payers.value.length > 0 &&
    remainingPayment.value === 0n,
);

function formatMinor(minor: bigint): string {
  return formatMinorAmount(minor, currency.value);
}

function today(): string {
  return new Date().toLocaleDateString('en-CA');
}

function addPayer() {
  payers.value.push({ memberId: '', amount: '' });
}

function removePayer(index: number) {
  payers.value.splice(index, 1);
}

function clearErrors() {
  for (const key of Object.keys(errors)) delete errors[key];
}

async function submit() {
  clearErrors();
  saving.value = true;
  const input: ExpenseInput = {
    description: form.description,
    amount: form.amount,
    categoryId: form.categoryId,
    expenseDate: form.expenseDate,
    notes: form.notes.trim() === '' ? null : form.notes,
    payers: payers.value.map<PayerRowInput>((p) => ({ memberId: p.memberId, amount: p.amount })),
    splitMethod: form.splitMethod,
    participants: selectedParticipants.value,
  };
  try {
    if (props.expenseId) {
      await expenses.update(props.expenseId, input);
      $q.notify({ message: 'Expense updated', color: 'positive' });
      await router.replace({
        name: 'expense-details',
        params: { groupId: props.groupId, expenseId: props.expenseId },
      });
    } else {
      const saved = await expenses.create(props.groupId, input);
      $q.notify({ message: 'Expense saved', color: 'positive' });
      await router.replace({
        name: 'expense-details',
        params: { groupId: props.groupId, expenseId: saved.id },
      });
    }
  } catch (error) {
    Object.assign(errors, fieldErrorsOf(error));
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    saving.value = false;
  }
}

async function loadExisting(expenseId: string) {
  const detail = await expenses.fetch(expenseId);
  const expenseCurrency = currency.value;
  form.amount = formatMinorAmount(detail.expense.amountMinor, expenseCurrency);
  form.description = detail.expense.description;
  form.categoryId = detail.expense.categoryId;
  form.expenseDate = detail.expense.expenseDate;
  form.notes = detail.expense.notes ?? '';
  form.splitMethod = detail.expense.splitMethod;
  payers.value = detail.payers.map((p) => ({
    memberId: p.memberId,
    amount: formatMinorAmount(p.amountMinor, expenseCurrency),
  }));
  const splitByMember = new Map(detail.splits.map((s) => [s.memberId, s]));
  participants.value = (group.value?.members ?? [])
    .filter((m) => m.status === 'active' || splitByMember.has(m.id))
    .map((m) => {
      const split = splitByMember.get(m.id);
      return { memberId: m.id, selected: Boolean(split), value: split?.inputValue ?? '' };
    });
}

onMounted(async () => {
  loading.value = true;
  try {
    group.value = await groups.fetchDetail(props.groupId);
    categories.value = await expenses.categories();
    if (props.expenseId) {
      await loadExisting(props.expenseId);
    } else {
      const active = (group.value?.members ?? []).filter((m) => m.status === 'active');
      const manager = active.find((m) => m.role === 'manager') ?? active[0];
      payers.value = [{ memberId: manager?.id ?? '', amount: '' }];
      participants.value = active.map((m) => ({ memberId: m.id, selected: true, value: '' }));
    }
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
    await router.replace({ name: 'group-expenses', params: { groupId: props.groupId } });
  } finally {
    loading.value = false;
  }
});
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
