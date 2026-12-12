import { defineStore } from 'pinia';
import { listActivity } from '@/application/activity';
import { useAppStore } from './app.store';

export const useActivityStore = defineStore('activity', () => {
  async function recent(groupId: string | null) {
    return listActivity(useAppStore().uow(), groupId);
  }

  return { recent };
});
