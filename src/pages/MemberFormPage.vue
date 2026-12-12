<template>
  <q-page class="q-pa-md">
    <h1 class="text-h5 text-weight-bold q-mb-md">{{ isEdit ? 'Edit member' : 'Add member' }}</h1>

    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading member" />
    </div>

    <q-form v-else novalidate class="sk-form" @submit.prevent="submit">
      <section class="sk-card q-pa-md q-mb-md">
        <q-input
          v-model="form.name"
          outlined
          label="Name"
          maxlength="60"
          autofocus
          :error="!!errors.name"
          :error-message="errors.name"
        />
        <q-input
          v-model="form.phone"
          outlined
          type="tel"
          label="Phone (optional)"
          maxlength="20"
          class="q-mt-md"
          :error="!!errors.phone"
          :error-message="errors.phone"
        />
        <q-select
          v-model="form.role"
          outlined
          emit-value
          map-options
          :options="roleOptions"
          label="Role"
          class="q-mt-md"
          hint="A manager can change group details and members."
        />
      </section>

      <div class="row q-gutter-sm justify-end">
        <q-btn
          flat
          no-caps
          label="Cancel"
          class="sk-touch"
          :to="{ name: 'group-members', params: { groupId } }"
        />
        <q-btn
          type="submit"
          unelevated
          no-caps
          color="primary"
          class="sk-touch"
          :label="isEdit ? 'Save changes' : 'Add member'"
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
import { fieldErrorsOf, userMessageOf } from '@/utils/form-errors';
import { useGroupsStore } from '@/stores/groups.store';
import { useMembersStore } from '@/stores/members.store';

const props = defineProps<{ groupId: string; memberId?: string }>();

const $q = useQuasar();
const router = useRouter();
const groups = useGroupsStore();
const membersStore = useMembersStore();

const isEdit = computed(() => Boolean(props.memberId));
const loading = ref(false);
const saving = ref(false);
const errors = reactive<Record<string, string>>({});

const form = reactive<{ name: string; phone: string; role: 'manager' | 'participant' }>({
  name: '',
  phone: '',
  role: 'participant',
});

const roleOptions = [
  { label: 'Participant', value: 'participant' },
  { label: 'Manager', value: 'manager' },
];

function clearErrors() {
  for (const key of Object.keys(errors)) delete errors[key];
}

async function submit() {
  clearErrors();
  saving.value = true;
  const input = { name: form.name, phone: form.phone || null, role: form.role };
  try {
    if (props.memberId) {
      await membersStore.update(props.memberId, input);
    } else {
      await membersStore.add(props.groupId, input);
    }
    $q.notify({ message: props.memberId ? 'Member updated' : 'Member added', color: 'positive' });
    await router.replace({ name: 'group-members', params: { groupId: props.groupId } });
  } catch (error) {
    Object.assign(errors, fieldErrorsOf(error));
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  if (!props.memberId) return;
  loading.value = true;
  try {
    const { members } = await groups.fetchDetail(props.groupId);
    const member = members.find((m) => m.id === props.memberId);
    if (!member) throw new Error('That member no longer exists');
    Object.assign(form, { name: member.name, phone: member.phone ?? '', role: member.role });
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
    await router.replace({ name: 'group-members', params: { groupId: props.groupId } });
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
</style>
