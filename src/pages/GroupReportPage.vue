<template>
  <q-page class="q-pa-md">
    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading report" />
    </div>

    <template v-else-if="report">
      <h1 class="text-h5 text-weight-bold q-mb-xs">Reports</h1>
      <p class="sk-muted q-mb-md">{{ report.group.name }} · {{ currency }}</p>

      <section class="sk-card q-pa-md q-mb-md" aria-labelledby="totals-heading">
        <h2 id="totals-heading" class="text-subtitle1 text-weight-medium q-mb-sm">Totals</h2>
        <dl class="sk-facts">
          <dt>Total spending</dt>
          <dd class="sk-amount">{{ currency }} {{ format(report.totalSpendMinor) }}</dd>
          <dt>Expenses</dt>
          <dd>
            {{ report.expenseCount
            }}<span v-if="report.deletedExpenseCount">
              ({{ report.deletedExpenseCount }} deleted, not counted)</span
            >
          </dd>
          <dt>Payments reversed</dt>
          <dd>{{ report.reversedSettlementCount }}</dd>
        </dl>
      </section>

      <section class="sk-card q-pa-md q-mb-md" aria-labelledby="month-heading">
        <h2 id="month-heading" class="text-subtitle1 text-weight-medium q-mb-sm">
          Spending over time
        </h2>
        <p v-if="report.spendByMonth.length === 0" class="sk-muted q-mb-none">No expenses yet.</p>
        <q-markup-table v-else flat dense class="sk-table">
          <thead>
            <tr>
              <th class="text-left">Month</th>
              <th class="text-right">Spent</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in report.spendByMonth" :key="m.month">
              <td class="text-left">{{ monthLabel(m.month) }}</td>
              <td class="text-right sk-amount">{{ format(m.totalMinor) }}</td>
            </tr>
          </tbody>
        </q-markup-table>
      </section>

      <section class="sk-card q-pa-md q-mb-md" aria-labelledby="category-heading">
        <h2 id="category-heading" class="text-subtitle1 text-weight-medium q-mb-sm">By category</h2>
        <p v-if="report.spendByCategory.length === 0" class="sk-muted q-mb-none">
          No expenses yet.
        </p>
        <q-markup-table v-else flat dense class="sk-table">
          <thead>
            <tr>
              <th class="text-left">Category</th>
              <th class="text-right">Spent</th>
              <th class="text-right">Share</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in report.spendByCategory" :key="c.name">
              <td class="text-left">{{ c.name }}</td>
              <td class="text-right sk-amount">{{ format(c.totalMinor) }}</td>
              <td class="text-right">{{ c.percent.toFixed(1) }}%</td>
            </tr>
          </tbody>
        </q-markup-table>
      </section>

      <section class="sk-card q-pa-md q-mb-md" aria-labelledby="member-heading">
        <h2 id="member-heading" class="text-subtitle1 text-weight-medium q-mb-sm">
          Contribution and share
        </h2>
        <q-markup-table flat dense class="sk-table">
          <thead>
            <tr>
              <th class="text-left">Member</th>
              <th class="text-right">Paid</th>
              <th class="text-right">Share</th>
              <th class="text-right">Position</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in report.members" :key="m.memberId">
              <td class="text-left">{{ m.name }}</td>
              <td class="text-right sk-amount">{{ format(m.paidMinor) }}</td>
              <td class="text-right sk-amount">{{ format(m.shareMinor) }}</td>
              <td class="text-right">{{ positionLabel(m.balanceMinor) }}</td>
            </tr>
          </tbody>
        </q-markup-table>
        <p class="sk-muted text-body2 q-mt-sm q-mb-none">
          Position includes recorded payments, so it matches the Balances screen.
        </p>
      </section>

      <section class="sk-card q-pa-md" aria-labelledby="settle-heading">
        <h2 id="settle-heading" class="text-subtitle1 text-weight-medium q-mb-sm">
          Payments over time
        </h2>
        <p v-if="report.settlementsByMonth.length === 0" class="sk-muted q-mb-none">
          No payments recorded.
        </p>
        <q-markup-table v-else flat dense class="sk-table">
          <thead>
            <tr>
              <th class="text-left">Month</th>
              <th class="text-right">Payments</th>
              <th class="text-right">Paid</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in report.settlementsByMonth" :key="s.month">
              <td class="text-left">{{ monthLabel(s.month) }}</td>
              <td class="text-right">{{ s.count }}</td>
              <td class="text-right sk-amount">{{ format(s.totalMinor) }}</td>
            </tr>
          </tbody>
        </q-markup-table>
      </section>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import type { GroupReport } from '@/application/reports';
import { formatMinorAmount, getCurrency, type CurrencyCode } from '@/domain';
import { useReportsStore } from '@/stores/reports.store';
import { userMessageOf } from '@/utils/form-errors';

const props = defineProps<{ groupId: string }>();

const $q = useQuasar();
const router = useRouter();
const reports = useReportsStore();

const report = ref<GroupReport | null>(null);
const loading = ref(true);

const currency = computed<CurrencyCode>(
  () => getCurrency(report.value?.group.currencyCode ?? 'INR').code,
);

function format(minor: bigint): string {
  return formatMinorAmount(minor, currency.value);
}

function monthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  });
}

function positionLabel(minor: bigint): string {
  if (minor > 0n) return `Gets back ${format(minor)}`;
  if (minor < 0n) return `Owes ${format(-minor)}`;
  return 'Settled';
}

onMounted(async () => {
  try {
    report.value = await reports.fetch(props.groupId);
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

.sk-table {
  background: transparent;
}
</style>
