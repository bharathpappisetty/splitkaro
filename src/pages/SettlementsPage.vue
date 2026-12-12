<template>
  <q-page class="q-pa-md">
    <div class="row items-center no-wrap q-mb-md">
      <h1 class="text-h5 text-weight-bold col ellipsis">Settlements</h1>
      <q-btn
        v-if="!isArchived"
        unelevated
        no-caps
        color="primary"
        class="sk-touch q-ml-sm"
        icon="add"
        label="Record"
        :to="{ name: 'settlement-new', params: { groupId } }"
      />
    </div>

    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading settlements" />
    </div>

    <template v-else-if="group">
      <q-banner v-if="isArchived" rounded class="sk-banner q-mb-md" role="status">
        This group is archived. Settlements can't be changed until it is unarchived.
      </q-banner>

      <p v-if="rows.length === 0" class="sk-muted">
        No payments recorded yet. Payments you record appear here.
      </p>

      <section v-for="row in rows" :key="row.id" class="sk-card q-pa-md q-mb-sm">
        <div class="row items-center no-wrap">
          <div class="col">
            <div class="text-weight-medium">
              {{ nameOf(row.fromMemberId) }} paid {{ nameOf(row.toMemberId) }}
            </div>
            <div class="sk-amount text-weight-bold">
              {{ currency }} {{ format(row.amountMinor) }}
            </div>
          </div>
          <q-badge
            :color="row.status === 'active' ? 'primary' : 'grey-7'"
            :label="row.status === 'active' ? 'Active' : 'Reversed'"
          />
        </div>
        <div class="sk-muted text-body2 q-mt-xs">
          {{ row.settlementDate }} · {{ methodLabel(row.paymentMethod) }}
          <span v-if="row.notes"> · {{ row.notes }}</span>
        </div>
        <div v-if="row.status === 'reversed'" class="text-body2 q-mt-xs">
          Reversed on {{ row.reversedAt?.slice(0, 10) }}: {{ row.reversalReason }}
        </div>
        <q-btn
          v-if="row.status === 'active' && !isArchived"
          flat
          no-caps
          color="negative"
          class="sk-touch q-mt-xs"
          icon="undo"
          label="Reverse"
          :loading="busyId === row.id"
          @click="reverse(row.id)"
        />
      </section>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import type { GroupDetail } from '@/application/group-management';
import type { PaymentMethod, SettlementRow } from '@/repositories/interfaces';
import { formatMinorAmount, getCurrency, type CurrencyCode } from '@/domain';
import { useGroupsStore } from '@/stores/groups.store';
import { useSettlementsStore } from '@/stores/settlements.store';
import { promptText } from '@/utils/confirm';
import { userMessageOf } from '@/utils/form-errors';

const props = defineProps<{ groupId: string }>();

const $q = useQuasar();
const router = useRouter();
const groups = useGroupsStore();
const settlements = useSettlementsStore();

const group = ref<GroupDetail | null>(null);
const rows = ref<SettlementRow[]>([]);
const loading = ref(true);
const busyId = ref<string | null>(null);

const currency = computed<CurrencyCode>(
  () => getCurrency(group.value?.group.currencyCode ?? 'INR').code,
);
const isArchived = computed(() => group.value?.group.status === 'archived');

const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  bank: 'Bank transfer',
  upi: 'UPI',
  other: 'Other',
};

function methodLabel(method: PaymentMethod): string {
  return METHOD_LABELS[method];
}

function format(minor: bigint): string {
  return formatMinorAmount(minor, currency.value);
}

function nameOf(memberId: string): string {
  return group.value?.members.find((m) => m.id === memberId)?.name ?? 'Former member';
}

async function load() {
  loading.value = true;
  try {
    group.value = await groups.fetchDetail(props.groupId);
    rows.value = await settlements.fetchHistory(props.groupId);
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
    await router.replace({ name: 'groups' });
  } finally {
    loading.value = false;
  }
}

async function reverse(settlementId: string) {
  const reason = await promptText({
    title: 'Reverse this payment?',
    message:
      'The payment stops counting toward balances. It stays in the history, marked as reversed.',
    label: 'Reason',
    okLabel: 'Reverse',
  });
  if (reason === null) return;

  busyId.value = settlementId;
  try {
    await settlements.reverse(settlementId, reason);
    $q.notify({ message: 'Payment reversed', color: 'positive' });
    await load();
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    busyId.value = null;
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
</style>
