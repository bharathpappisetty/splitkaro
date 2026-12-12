<template>
  <q-page class="q-pa-md q-pb-xl">
    <div class="row items-center no-wrap q-mb-md">
      <q-btn
        flat
        round
        icon="arrow_back"
        aria-label="Back to group"
        class="q-mr-xs"
        :to="{ name: 'group-details', params: { groupId } }"
      />
      <h1 class="text-h5 text-weight-bold col ellipsis">Members</h1>
    </div>

    <div v-if="loading" class="row justify-center q-pa-xl">
      <q-spinner-dots size="32px" color="primary" aria-label="Loading members" />
    </div>

    <template v-else-if="detail">
      <q-banner v-if="isArchived" rounded class="sk-banner q-mb-md" role="status">
        This group is archived. Members can't be changed until it is unarchived.
      </q-banner>

      <q-list separator class="sk-list">
        <q-item v-for="member in detail.members" :key="member.id" class="sk-touch">
          <q-item-section avatar>
            <MemberAvatar :name="member.name" :inactive="member.status === 'inactive'" />
          </q-item-section>

          <q-item-section>
            <q-item-label class="text-weight-medium">{{ member.name }}</q-item-label>
            <q-item-label caption class="sk-muted">
              {{ roleLabel(member.role) }} ·
              {{ member.status === 'active' ? 'Active' : 'Inactive' }}
              <span v-if="member.phone"> · {{ member.phone }}</span>
            </q-item-label>
          </q-item-section>

          <q-item-section side>
            <div class="row no-wrap q-gutter-xs">
              <q-btn
                v-if="!isArchived"
                flat
                round
                icon="edit"
                :aria-label="`Edit ${member.name}`"
                :to="{ name: 'member-edit', params: { groupId, memberId: member.id } }"
              />
              <q-btn
                v-if="!isArchived"
                flat
                round
                :icon="member.status === 'active' ? 'person_off' : 'person_add'"
                :aria-label="
                  member.status === 'active'
                    ? `Deactivate ${member.name}`
                    : `Reactivate ${member.name}`
                "
                @click="toggleActive(member)"
              />
            </div>
          </q-item-section>
        </q-item>
      </q-list>

      <EmptyState
        v-if="detail.members.length === 0"
        icon="group_add"
        title="No members yet"
        message="Add the people who share expenses in this group."
      />

      <q-page-sticky v-if="!isArchived" position="bottom-right" :offset="[16, 16]">
        <q-btn
          fab
          icon="person_add"
          color="primary"
          aria-label="Add member"
          :to="{ name: 'member-new', params: { groupId } }"
        />
      </q-page-sticky>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import type { GroupDetail } from '@/application/group-management';
import EmptyState from '@/components/common/EmptyState.vue';
import MemberAvatar from '@/components/members/MemberAvatar.vue';
import type { MemberRow } from '@/repositories/interfaces';
import { useGroupsStore } from '@/stores/groups.store';
import { useMembersStore } from '@/stores/members.store';
import { confirmAction } from '@/utils/confirm';
import { userMessageOf } from '@/utils/form-errors';

const props = defineProps<{ groupId: string }>();

const $q = useQuasar();
const router = useRouter();
const groups = useGroupsStore();
const members = useMembersStore();

const detail = ref<GroupDetail | null>(null);
const loading = ref(true);
const isArchived = computed(() => detail.value?.group.status === 'archived');

function roleLabel(role: MemberRow['role']): string {
  return role === 'manager' ? 'Manager' : 'Participant';
}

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

async function toggleActive(member: MemberRow) {
  const activate = member.status === 'inactive';
  const confirmed = await confirmAction({
    title: activate ? `Reactivate ${member.name}?` : `Deactivate ${member.name}?`,
    message: activate
      ? 'They will be offered again as a participant in new expenses.'
      : 'Their past expenses and settlements stay visible. They will no longer be offered in new expenses.',
    okLabel: activate ? 'Reactivate' : 'Deactivate',
  });
  if (!confirmed) return;

  try {
    await members.setActive(member.id, activate);
    await load();
  } catch (error) {
    $q.notify({ message: userMessageOf(error), color: 'negative' });
  }
}

onMounted(() => {
  void load();
});
</script>

<style scoped>
.sk-list {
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
