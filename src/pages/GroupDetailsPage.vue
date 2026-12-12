<template>
  <q-page class="q-pa-md">
    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading group" />
    </div>

    <template v-else-if="detail">
      <div class="row items-center no-wrap q-mb-xs">
        <h1 class="text-h5 text-weight-bold col ellipsis">{{ detail.group.name }}</h1>
        <q-badge
          :color="isArchived ? 'grey-7' : 'primary'"
          :label="isArchived ? 'Archived' : 'Active'"
          class="q-ml-sm"
        />
      </div>
      <p v-if="detail.group.description" class="sk-muted q-mb-md">{{ detail.group.description }}</p>

      <q-banner v-if="isArchived" rounded class="sk-banner q-mb-md" role="status">
        This group is archived and read-only. Unarchive it to add expenses, members or changes.
      </q-banner>

      <section class="sk-card q-pa-md q-mb-md">
        <dl class="sk-facts">
          <dt>Currency</dt>
          <dd>{{ detail.group.currencyCode }}</dd>
          <dt>Members</dt>
          <dd>{{ detail.members.length }}</dd>
          <template v-if="detail.group.startDate || detail.group.endDate">
            <dt>Dates</dt>
            <dd>{{ dateRange }}</dd>
          </template>
        </dl>
      </section>

      <div class="column q-gutter-sm">
        <q-btn
          unelevated
          no-caps
          color="primary"
          class="sk-touch"
          icon="receipt_long"
          label="Expenses"
          :to="{ name: 'group-expenses', params: { groupId } }"
        />
        <q-btn
          unelevated
          no-caps
          color="primary"
          class="sk-touch"
          icon="group"
          label="Members"
          :to="{ name: 'group-members', params: { groupId } }"
        />
        <q-btn
          unelevated
          no-caps
          color="primary"
          class="sk-touch"
          icon="balance"
          label="Balances"
          :to="{ name: 'group-balances', params: { groupId } }"
        />
        <q-btn
          v-if="!isArchived"
          outline
          no-caps
          color="primary"
          class="sk-touch"
          icon="edit"
          label="Edit group"
          :to="{ name: 'group-edit', params: { groupId } }"
        />
        <q-btn
          unelevated
          no-caps
          color="primary"
          class="sk-touch"
          icon="insights"
          label="Reports"
          :to="{ name: 'group-reports', params: { groupId } }"
        />
        <q-btn
          outline
          no-caps
          color="primary"
          class="sk-touch"
          icon="ios_share"
          label="Export group backup"
          :loading="busy"
          @click="exportGroup"
        />
        <q-btn
          flat
          no-caps
          :color="isArchived ? 'primary' : 'negative'"
          class="sk-touch"
          :icon="isArchived ? 'unarchive' : 'archive'"
          :label="isArchived ? 'Unarchive group' : 'Archive group'"
          :loading="busy"
          @click="toggleArchive"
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
import { useBackupStore } from '@/stores/backup.store';
import { useGroupsStore } from '@/stores/groups.store';
import { confirmAction } from '@/utils/confirm';
import { shareTextFile } from '@/utils/file-transfer';
import { userMessageOf } from '@/utils/form-errors';

const props = defineProps<{ groupId: string }>();

const $q = useQuasar();
const router = useRouter();
const groups = useGroupsStore();
const backup = useBackupStore();

const detail = ref<GroupDetail | null>(null);
const loading = ref(true);
const busy = ref(false);

const isArchived = computed(() => detail.value?.group.status === 'archived');

const dateRange = computed(() => {
  const group = detail.value?.group;
  if (!group) return '';
  return [group.startDate, group.endDate].filter(Boolean).join(' to ');
});

async function load() {
  loading.value = true;
  try {
    detail.value = await groups.fetchDetail(props.groupId);
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
    await router.replace({ name: 'groups' });
  } finally {
    loading.value = false;
  }
}

async function toggleArchive() {
  const group = detail.value?.group;
  if (!group) return;
  const archive = group.status === 'active';
  const confirmed = await confirmAction({
    title: archive ? 'Archive this group?' : 'Unarchive this group?',
    message: archive
      ? 'The group and its history stay visible but become read-only. You can unarchive it at any time.'
      : 'The group becomes editable again.',
    okLabel: archive ? 'Archive' : 'Unarchive',
  });
  if (!confirmed) return;

  busy.value = true;
  try {
    await groups.setArchived(group.id, archive);
    await load();
    $q.notify({ message: archive ? 'Group archived' : 'Group unarchived', color: 'positive' });
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    busy.value = false;
  }
}

async function exportGroup() {
  busy.value = true;
  try {
    const { fileName, contents } = await backup.build(props.groupId);
    await shareTextFile(fileName, contents, 'bbnsplit group backup');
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
  font-variant-numeric: tabular-nums;
}
</style>
