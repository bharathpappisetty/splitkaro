<template>
  <q-page class="q-pa-md">
    <h1 class="text-h5 text-weight-bold q-mb-xs">Dashboard</h1>
    <p class="sk-muted q-mb-lg">{{ activeSummary }}</p>

    <div v-if="!groups.loaded" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading" />
    </div>

    <template v-else-if="activeGroups.length > 0">
      <GroupCard
        v-for="group in activeGroups"
        :key="group.id"
        :group="group"
        :member-count="groups.memberCounts[group.id] ?? 0"
        :position="positions[group.id] ?? null"
      />
      <q-btn
        class="q-mt-sm sk-touch"
        flat
        no-caps
        color="primary"
        label="All groups"
        :to="{ name: 'groups' }"
      />
    </template>

    <EmptyState
      v-else
      icon="account_balance_wallet"
      title="No groups yet"
      message="Create a group to start recording shared expenses. Everything stays on this device."
    >
      <q-btn
        unelevated
        no-caps
        color="primary"
        class="sk-touch"
        label="Create group"
        :to="{ name: 'group-new' }"
      />
    </EmptyState>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import EmptyState from '@/components/common/EmptyState.vue';
import GroupCard from '@/components/groups/GroupCard.vue';
import { formatMinorAmount, getCurrency } from '@/domain';
import { useGroupsStore } from '@/stores/groups.store';
import { useSettlementsStore } from '@/stores/settlements.store';

const groups = useGroupsStore();
const settlements = useSettlementsStore();

/** Manager's position per group ID. Each group keeps its own currency, so nothing is summed across groups. */
const positions = ref<Record<string, string>>({});

function positionText(minor: bigint, currencyCode: string): string {
  const currency = getCurrency(currencyCode).code;
  const amount = formatMinorAmount(minor < 0n ? -minor : minor, currency);
  if (minor > 0n) return `You get back ${amount}`;
  if (minor < 0n) return `You owe ${amount}`;
  return 'You are settled';
}

async function loadPositions(): Promise<void> {
  const next: Record<string, string> = {};
  for (const group of activeGroups.value) {
    const view = await settlements.fetchBalances(group.id);
    const manager = view.balances.find((b) => b.member.role === 'manager');
    if (manager) next[group.id] = positionText(manager.balanceMinor, group.currencyCode);
  }
  positions.value = next;
}

const activeGroups = computed(() =>
  groups.groups.filter((group) => group.status === 'active').slice(0, 5),
);

const activeSummary = computed(() => {
  const count = groups.groups.filter((group) => group.status === 'active').length;
  if (!groups.loaded) return 'Loading your groups…';
  return count === 1 ? '1 active group' : `${count} active groups`;
});

onMounted(async () => {
  await groups.load();
  await loadPositions();
});
</script>

<style scoped>
.sk-muted {
  color: var(--sk-text-muted);
}
</style>
