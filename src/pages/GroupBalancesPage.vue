<template>
  <q-page class="q-pa-md">
    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading balances" />
    </div>

    <template v-else-if="view">
      <div class="row items-center no-wrap q-mb-xs">
        <h1 class="text-h5 text-weight-bold col ellipsis">Balances</h1>
        <q-btn flat round icon="refresh" aria-label="Recalculate balances" @click="load" />
      </div>
      <p class="sk-muted q-mb-md">{{ view.group.name }} · {{ currency }}</p>

      <q-banner v-if="isArchived" rounded class="sk-banner q-mb-md" role="status">
        This group is archived. Balances are shown as they stand; payments can't be recorded.
      </q-banner>

      <section class="sk-card q-pa-md q-mb-md" aria-label="Summary">
        <dl class="sk-facts">
          <dt>To receive</dt>
          <dd class="sk-amount">{{ currency }} {{ format(totalToReceive) }}</dd>
          <dt>To pay</dt>
          <dd class="sk-amount">{{ currency }} {{ format(totalToPay) }}</dd>
        </dl>
      </section>

      <q-btn-toggle
        v-model="filter"
        no-caps
        unelevated
        spread
        toggle-color="primary"
        :options="filterOptions"
        class="q-mb-md"
        aria-label="Filter members by balance"
      />

      <q-list separator class="sk-card q-mb-md">
        <q-item v-for="row in visibleRows" :key="row.member.id">
          <q-item-section>
            <q-item-label>
              {{ row.member.name }}
              <q-badge
                v-if="row.member.status === 'inactive'"
                color="grey-7"
                label="Inactive"
                class="q-ml-xs"
              />
            </q-item-label>
            <q-item-label caption>{{ labelOf(row.balanceMinor) }}</q-item-label>
          </q-item-section>
          <q-item-section side>
            <span class="sk-amount">{{ currency }} {{ format(absolute(row.balanceMinor)) }}</span>
          </q-item-section>
        </q-item>
        <q-item v-if="visibleRows.length === 0">
          <q-item-section class="sk-muted">No members match this filter.</q-item-section>
        </q-item>
      </q-list>

      <section class="sk-card q-pa-md q-mb-md" aria-labelledby="suggest-heading">
        <h2 id="suggest-heading" class="text-subtitle1 text-weight-medium q-mb-xs">
          Suggested payments
        </h2>
        <p class="sk-muted text-body2 q-mb-sm">
          These are suggestions, not payments. Record one only after the money has actually moved.
        </p>
        <p v-if="view.suggestions.length === 0" class="sk-muted q-mb-none">Everyone is settled.</p>
        <div
          v-for="(suggestion, index) in view.suggestions"
          :key="index"
          class="row items-center no-wrap q-py-sm"
        >
          <div class="col">
            <div>
              {{ nameOf(suggestion.fromMemberId) }} pays {{ nameOf(suggestion.toMemberId) }}
            </div>
            <div class="sk-amount text-weight-bold">
              {{ currency }} {{ format(suggestion.amountMinor) }}
            </div>
          </div>
          <q-btn
            v-if="!isArchived"
            unelevated
            no-caps
            color="primary"
            class="sk-touch"
            label="Record"
            :to="recordTo(suggestion)"
          />
        </div>
      </section>

      <div class="column q-gutter-sm">
        <q-btn
          v-if="!isArchived"
          unelevated
          no-caps
          color="primary"
          class="sk-touch"
          icon="payments"
          label="Record a payment"
          :to="{ name: 'settlement-new', params: { groupId } }"
        />
        <q-btn
          outline
          no-caps
          color="primary"
          class="sk-touch"
          icon="history"
          label="Settlement history"
          :to="{ name: 'group-settlements', params: { groupId } }"
        />
      </div>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import type { GroupBalances } from '@/application/settlement-management';
import {
  formatMinorAmount,
  getCurrency,
  type CurrencyCode,
  type SettlementSuggestion,
} from '@/domain';
import { useSettlementsStore } from '@/stores/settlements.store';
import { userMessageOf } from '@/utils/form-errors';

const props = defineProps<{ groupId: string }>();

const $q = useQuasar();
const router = useRouter();
const settlements = useSettlementsStore();

const view = ref<GroupBalances | null>(null);
const loading = ref(true);
type Filter = 'all' | 'owes' | 'receives' | 'settled';
const filter = ref<Filter>('all');

const filterOptions = [
  { label: 'All', value: 'all' },
  { label: 'Owes', value: 'owes' },
  { label: 'Gets back', value: 'receives' },
  { label: 'Settled', value: 'settled' },
];

const currency = computed<CurrencyCode>(
  () => getCurrency(view.value?.group.currencyCode ?? 'INR').code,
);
const isArchived = computed(() => view.value?.group.status === 'archived');

const visibleRows = computed(() => {
  const rows = view.value?.balances ?? [];
  switch (filter.value) {
    case 'owes':
      return rows.filter((r) => r.balanceMinor < 0n);
    case 'receives':
      return rows.filter((r) => r.balanceMinor > 0n);
    case 'settled':
      return rows.filter((r) => r.balanceMinor === 0n);
    default:
      return rows;
  }
});

const totalToReceive = computed(() =>
  (view.value?.balances ?? []).reduce((t, r) => (r.balanceMinor > 0n ? t + r.balanceMinor : t), 0n),
);
const totalToPay = computed(() =>
  (view.value?.balances ?? []).reduce((t, r) => (r.balanceMinor < 0n ? t - r.balanceMinor : t), 0n),
);

function format(minor: bigint): string {
  return formatMinorAmount(minor, currency.value);
}

function absolute(minor: bigint): bigint {
  return minor < 0n ? -minor : minor;
}

function labelOf(minor: bigint): string {
  if (minor > 0n) return 'Gets back';
  if (minor < 0n) return 'Owes';
  return 'Settled';
}

function nameOf(memberId: string): string {
  return view.value?.balances.find((r) => r.member.id === memberId)?.member.name ?? 'Former member';
}

/** Plain decimal text (no currency symbol or grouping), as the amount field expects. */
function toDecimalInput(minor: bigint): string {
  const exponent = getCurrency(currency.value).exponent;
  if (exponent === 0) return minor.toString();
  const text = minor.toString().padStart(exponent + 1, '0');
  return `${text.slice(0, -exponent)}.${text.slice(-exponent)}`;
}

function recordTo(suggestion: SettlementSuggestion) {
  return {
    name: 'settlement-new',
    params: { groupId: props.groupId },
    query: {
      from: suggestion.fromMemberId,
      to: suggestion.toMemberId,
      amount: toDecimalInput(suggestion.amountMinor),
    },
  };
}

async function load() {
  loading.value = true;
  try {
    view.value = await settlements.fetchBalances(props.groupId);
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
    await router.replace({ name: 'groups' });
  } finally {
    loading.value = false;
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

.sk-muted {
  color: var(--sk-text-muted);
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
