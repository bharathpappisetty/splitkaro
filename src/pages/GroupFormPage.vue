<template>
  <q-page class="q-pa-md">
    <h1 class="text-h5 text-weight-bold q-mb-md">{{ isEdit ? 'Edit group' : 'New group' }}</h1>

    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading group" />
    </div>

    <q-form v-else novalidate class="sk-form" @submit.prevent="submit">
      <section class="sk-card q-pa-md q-mb-md">
        <q-input
          v-model="form.name"
          outlined
          label="Group name"
          maxlength="80"
          autofocus
          :error="!!errors.name"
          :error-message="errors.name"
        />
        <q-input
          v-model="form.description"
          outlined
          type="textarea"
          autogrow
          label="Description (optional)"
          maxlength="280"
          class="q-mt-md"
          :error="!!errors.description"
          :error-message="errors.description"
        />
      </section>

      <section class="sk-card q-pa-md q-mb-md">
        <q-select
          v-if="!isEdit"
          v-model="form.currencyCode"
          outlined
          emit-value
          map-options
          use-input
          input-debounce="0"
          :options="currencyOptions"
          label="Currency"
          hint="Every expense and balance in this group uses this currency. It can't be changed later."
          :error="!!errors.currencyCode"
          :error-message="errors.currencyCode"
        />
        <q-input
          v-else
          outlined
          readonly
          label="Currency"
          :model-value="form.currencyCode"
          hint="Fixed when the group is created."
        />

        <div class="row q-col-gutter-md q-mt-xs">
          <div class="col-12 col-sm-6">
            <q-input
              v-model="form.startDate"
              outlined
              type="date"
              label="Start date (optional)"
              :error="!!errors.startDate"
              :error-message="errors.startDate"
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model="form.endDate"
              outlined
              type="date"
              label="End date (optional)"
              :error="!!errors.endDate"
              :error-message="errors.endDate"
            />
          </div>
        </div>
      </section>

      <section v-if="!isEdit" class="sk-card q-pa-md q-mb-md">
        <q-input
          v-model="form.managerName"
          outlined
          label="Your name"
          hint="You are added as the group's first member and manager."
          maxlength="60"
          :error="!!errors.managerName"
          :error-message="errors.managerName"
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
          :label="isEdit ? 'Save changes' : 'Create group'"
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
import { SUPPORTED_CURRENCY_CODES } from '@/domain';
import { useGroupsStore } from '@/stores/groups.store';
import { fieldErrorsOf, userMessageOf } from '@/utils/form-errors';

const props = defineProps<{ groupId?: string }>();

const $q = useQuasar();
const router = useRouter();
const groupsStore = useGroupsStore();

const isEdit = computed(() => Boolean(props.groupId));
const cancelTo = computed(() =>
  props.groupId
    ? { name: 'group-details', params: { groupId: props.groupId } }
    : { name: 'groups' },
);

const loading = ref(false);
const saving = ref(false);
const errors = reactive<Record<string, string>>({});

const form = reactive({
  name: '',
  description: '',
  currencyCode: defaultCurrency(),
  startDate: '',
  endDate: '',
  managerName: '',
});

const currencyOptions = SUPPORTED_CURRENCY_CODES.map((code) => ({ label: code, value: code }));

/** Suggests a currency from the device region. The user must still confirm it. */
function defaultCurrency(): string {
  const region = (navigator.language.split('-')[1] ?? '').toUpperCase();
  const byRegion: Record<string, string> = {
    IN: 'INR',
    US: 'USD',
    GB: 'GBP',
    AE: 'AED',
    AU: 'AUD',
    CA: 'CAD',
    SG: 'SGD',
    JP: 'JPY',
    KR: 'KRW',
    CH: 'CHF',
    SA: 'SAR',
    QA: 'QAR',
    KW: 'KWD',
    MY: 'MYR',
    PH: 'PHP',
    TH: 'THB',
    ZA: 'ZAR',
    NZ: 'NZD',
    KE: 'KES',
    BH: 'BHD',
    OM: 'OMR',
  };
  return byRegion[region] ?? 'USD';
}

function clearErrors() {
  for (const key of Object.keys(errors)) delete errors[key];
}

function payload() {
  return {
    name: form.name,
    description: form.description,
    currencyCode: form.currencyCode,
    startDate: form.startDate || null,
    endDate: form.endDate || null,
  };
}

async function submit() {
  clearErrors();
  saving.value = true;
  try {
    if (props.groupId) {
      await groupsStore.update(props.groupId, payload());
      $q.notify({ message: 'Group updated', color: 'positive' });
      await router.replace({ name: 'group-details', params: { groupId: props.groupId } });
    } else {
      const group = await groupsStore.create({ ...payload(), managerName: form.managerName });
      $q.notify({ message: 'Group created', color: 'positive' });
      await router.replace({ name: 'group-details', params: { groupId: group.id } });
    }
  } catch (error) {
    Object.assign(errors, fieldErrorsOf(error));
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  if (!props.groupId) return;
  loading.value = true;
  try {
    const { group } = await groupsStore.fetchDetail(props.groupId);
    Object.assign(form, {
      name: group.name,
      description: group.description ?? '',
      currencyCode: group.currencyCode,
      startDate: group.startDate ?? '',
      endDate: group.endDate ?? '',
    });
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
</style>
