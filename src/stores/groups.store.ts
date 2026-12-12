import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  createGroup,
  getGroupDetail,
  listGroups,
  setGroupArchived,
  updateGroup,
  type GroupDetail,
} from '@/application/group-management';
import type { GroupInput } from '@/application/validation';
import type { GroupRecord } from '@/repositories/interfaces';
import { useAppStore } from './app.store';

export const useGroupsStore = defineStore('groups', () => {
  const groups = ref<GroupRecord[]>([]);
  const loaded = ref(false);
  /** Member count per group ID, for group cards. */
  const memberCounts = ref<Record<string, number>>({});

  async function load(): Promise<void> {
    const uow = useAppStore().uow();
    groups.value = await listGroups(uow);
    const counts: Record<string, number> = {};
    for (const group of groups.value) {
      counts[group.id] = (await uow.repositories.members.listByGroup(group.id)).length;
    }
    memberCounts.value = counts;
    loaded.value = true;
  }

  async function fetchDetail(groupId: string): Promise<GroupDetail> {
    return getGroupDetail(useAppStore().uow(), groupId);
  }

  async function create(input: GroupInput & { managerName: string }): Promise<GroupRecord> {
    const group = await createGroup(useAppStore().uow(), input);
    await load();
    return group;
  }

  async function update(groupId: string, input: GroupInput): Promise<GroupRecord> {
    const group = await updateGroup(useAppStore().uow(), groupId, input);
    await load();
    return group;
  }

  async function setArchived(groupId: string, archived: boolean): Promise<GroupRecord> {
    const group = await setGroupArchived(useAppStore().uow(), groupId, archived);
    await load();
    return group;
  }

  return { groups, loaded, memberCounts, load, fetchDetail, create, update, setArchived };
});
