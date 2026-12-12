<template>
  <q-page class="q-pa-md">
    <h1 class="text-h5 text-weight-bold q-mb-md">Backup and restore</h1>

    <section class="sk-card q-pa-md q-mb-md" aria-labelledby="export-heading">
      <h2 id="export-heading" class="text-subtitle1 text-weight-medium q-mb-xs">
        Export all groups
      </h2>
      <p class="text-body2 sk-muted q-mb-md">
        Creates one JSON file with every group, member, expense, payment and activity entry. Save it
        to Drive or Files to keep a copy outside this device.
      </p>
      <q-btn
        unelevated
        no-caps
        color="primary"
        class="sk-touch"
        icon="ios_share"
        label="Export backup"
        :loading="busy"
        @click="exportAll"
      />
    </section>

    <section class="sk-card q-pa-md" aria-labelledby="restore-heading">
      <h2 id="restore-heading" class="text-subtitle1 text-weight-medium q-mb-xs">
        Restore a backup
      </h2>
      <p class="text-body2 sk-muted q-mb-md">
        Each group in the file is added as a new copy with new IDs. Existing groups are not changed,
        so restoring the same file twice creates duplicates. Balances are checked before anything is
        saved; if they don't match, nothing is restored.
      </p>
      <q-btn
        outline
        no-caps
        color="primary"
        class="sk-touch"
        icon="restore"
        label="Choose backup file"
        :loading="busy"
        @click="fileInput?.click()"
      />
      <input
        ref="fileInput"
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Backup file"
        @change="onFileChosen"
      />
    </section>
  </q-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import { useBackupStore } from '@/stores/backup.store';
import { confirmAction } from '@/utils/confirm';
import { userMessageOf } from '@/utils/form-errors';
import { shareTextFile } from '@/utils/file-transfer';

const $q = useQuasar();
const router = useRouter();
const backup = useBackupStore();

const busy = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

async function exportAll() {
  busy.value = true;
  try {
    const { fileName, contents } = await backup.build(null);
    await shareTextFile(fileName, contents, 'bbnsplit backup');
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    busy.value = false;
  }
}

async function onFileChosen(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  const confirmed = await confirmAction({
    title: 'Restore this backup?',
    message:
      'Every group in the file is added as a new copy. Existing data is not changed. Restoring the same file again creates duplicates.',
    okLabel: 'Restore',
  });
  if (!confirmed) return;

  busy.value = true;
  try {
    const summary = await backup.restoreFromText(await file.text());
    $q.notify({
      message: `Restored ${summary.groups} groups, ${summary.members} members, ${summary.expenses} expenses and ${summary.settlements} payments`,
      color: 'positive',
      multiLine: true,
    });
    await router.push({ name: 'groups' });
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    busy.value = false;
  }
}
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
</style>
