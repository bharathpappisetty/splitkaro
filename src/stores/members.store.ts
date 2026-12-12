import { defineStore } from 'pinia';
import { addMember, setMemberActive, updateMember } from '@/application/group-management';
import type { MemberInput } from '@/application/validation';
import type { MemberRow } from '@/repositories/interfaces';
import { useAppStore } from './app.store';

/** Member writes. Reads come from the group detail, so the groups store reloads after each write. */
export const useMembersStore = defineStore('members', () => {
  async function add(groupId: string, input: MemberInput): Promise<MemberRow> {
    return addMember(useAppStore().uow(), groupId, input);
  }

  async function update(memberId: string, input: MemberInput): Promise<MemberRow> {
    return updateMember(useAppStore().uow(), memberId, input);
  }

  async function setActive(memberId: string, active: boolean): Promise<MemberRow> {
    return setMemberActive(useAppStore().uow(), memberId, active);
  }

  return { add, update, setActive };
});
