<template>
  <q-page class="q-pa-md">
    <h1 class="text-h5 text-weight-bold q-mb-md">Record a payment</h1>

    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading balances" />
    </div>

    <template v-else-if="view">
      <q-banner v-if="isArchived" rounded class="sk-banner q-mb-md" role="status">
        This group is archived, so payments can't be recorded until it is unarchived.
      </q-banner>

      <q-form novalidate class="sk-form" @submit.prevent="submit">
        <section class="sk-card q-pa-md q-mb-md">
          <p class="sk-muted text-body2 q-mb-md">
            Record only a payment that has actually happened. Partial payments are fine.
          </p>
          <q-select
            v-model="form.fromMemberId"
            outlined
            emit-value
            map-options
            :options="memberOptions"
            label="Paid by"
            :error="!!errors.fromMemberId"
            :error-message="errors.fromMemberId"
          />
          <q-select
            v-model="form.toMemberId"
            outlined
            emit-value
            map-options
            :options="memberOptions"
            label="Paid to"
            class="q-mt-md"
            :error="!!errors.toMemberId"
            :error-message="errors.toMemberId"
          />
          <q-input
            v-model="form.amount"
            outlined
            inputmode="decimal"
            :label="`Amount (${currency})`"
            class="q-mt-md"
            :error="!!errors.amount"
            :error-message="errors.amount"
          />
          <q-input
            v-model="form.settlementDate"
            outlined
            label="Date"
            hint="YYYY-MM-DD"
            class="q-mt-md"
            :error="!!errors.settlementDate"
            :error-message="errors.settlementDate"
          />
          <q-select
            v-model="form.paymentMethod"
            outlined
            emit-value
            map-options
            :options="methodOptions"
            label="Payment method"
            class="q-mt-md"
            :error="!!errors.paymentMethod"
            :error-message="errors.paymentMethod"
          />
          <q-input
            v-model="form.notes"
            outlined
            type="textarea"
            autogrow
            label="Notes (optional)"
            maxlength="500"
            class="q-mt-md"
            :error="!!errors.notes"
            :error-message="errors.notes"
          />
        </section>

        <section
          v-if="contextLines.length > 0"
          class="sk-card q-pa-md q-mb-md"
          aria-label="Current position"
        >
          <p v-for="line in contextLines" :key="line" class="q-my-xs">{{ line }}</p>
        </section>

        <div class="row q-gutter-sm justify-end">
          <q-btn
            flat
            no-caps
            label="Cancel"
            class="sk-touch"
            :to="{ name: 'group-balances', params: { groupId } }"
          />
          <q-btn
            type="submit"
            unelevated
            no-caps
            color="primary"
            class="sk-touch"
            label="Record payment"
            :disable="isArchived"
            :loading="saving"
          />
        </div>
      </q-form>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import type { GroupBalances } from '@/application/settlement-management';
import type { PaymentMethod } from '@/repositories/interfaces';
import { formatMinorAmount, getCurrency, type CurrencyCode } from '@/domain';
import { useSettlementsStore } from '@/stores/settlements.store';
import { confirmAction } from '@/utils/confirm';
import { fieldErrorsOf, userMessageOf } from '@/utils/form-errors';

const props = defineProps<{ groupId: string }>();

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const settlements = useSettlementsStore();

const view = ref<GroupBalances | null>(null);
const loading = ref(true);
const saving = ref(false);
const errors = reactive<Record<string, string>>({});

interface SettlementFormState {
  fromMemberId: string;
  toMemberId: string;
  amount: string;
  settlementDate: string;
  paymentMethod: PaymentMethod;
  notes: string;
}

const form = reactive<SettlementFormState>({
  fromMemberId: queryText('from'),
  toMemberId: queryText('to'),
  amount: queryText('amount'),
  settlementDate: todayIso(),
  paymentMethod: 'cash',
  notes: '',
});

const methodOptions = [
  { label: 'Cash', value: 'cash' },
  { label: 'Bank transfer', value: 'bank' },
  { label: 'UPI', value: 'upi' },
  { label: 'Other', value: 'other' },
];

const currency = computed<CurrencyCode>(
  () => getCurrency(view.value?.group.currencyCode ?? 'INR').code,
);
const isArchived = computed(() => view.value?.group.status === 'archived');

const memberOptions = computed(() =>
  (view.value?.balances ?? [])
    .filter(
      (r) =>
        r.member.status === 'active' ||
        r.member.id === form.fromMemberId ||
        r.member.id === form.toMemberId,
    )
    .map((r) => ({ label: r.member.name, value: r.member.id })),
);

/** Shows the chosen members' current positions, so the manager sees the context before saving. */
const contextLines = computed(() => {
  const rows = view.value?.balances ?? [];
  return [form.fromMemberId, form.toMemberId]
    .map((id) => rows.find((r) => r.member.id === id))
    .filter((r): r is NonNullable<typeof r> => r !== undefined)
    .map((r) => {
      const amount = formatMinorAmount(
        r.balanceMinor < 0n ? -r.balanceMinor : r.balanceMinor,
        currency.value,
      );
      if (r.balanceMinor > 0n) return `${r.member.name} gets back ${amount}`;
      if (r.balanceMinor < 0n) return `${r.member.name} owes ${amount}`;
      return `${r.member.name} is settled`;
    });
});

function queryText(key: string): string {
  const value = route.query[key];
  return typeof value === 'string' ? value : '';
}

function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function clearErrors() {
  for (const key of Object.keys(errors)) delete errors[key];
}

async function submit() {
  clearErrors();
  const fromName = view.value?.balances.find((r) => r.member.id === form.fromMemberId)?.member.name;
  const toName = view.value?.balances.find((r) => r.member.id === form.toMemberId)?.member.name;
  const confirmed = await confirmAction({
    title: 'Record this payment?',
    message: `${fromName ?? 'Someone'} paid ${toName ?? 'someone'} ${currency.value} ${form.amount}. Only confirm if the money has actually moved.`,
    okLabel: 'Record',
  });
  if (!confirmed) return;

  saving.value = true;
  try {
    await settlements.record(props.groupId, {
      fromMemberId: form.fromMemberId,
      toMemberId: form.toMemberId,
      amount: form.amount,
      settlementDate: form.settlementDate,
      paymentMethod: form.paymentMethod,
      notes: form.notes,
    });
    $q.notify({ message: 'Payment recorded', color: 'positive' });
    await router.replace({ name: 'group-settlements', params: { groupId: props.groupId } });
  } catch (error) {
    Object.assign(errors, fieldErrorsOf(error));
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  try {
    view.value = await settlements.fetchBalances(props.groupId);
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
    await router.replace({ name: 'groups' });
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

.sk-banner {
  background: var(--sk-surface-raised);
  border: 1px solid var(--sk-border);
}

.sk-muted {
  color: var(--sk-text-muted);
}
</style>
