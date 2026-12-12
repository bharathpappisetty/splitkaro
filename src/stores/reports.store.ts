import { defineStore } from 'pinia';
import { getGroupReport } from '@/application/reports';
import { useAppStore } from './app.store';

export const useReportsStore = defineStore('reports', () => {
  async function fetch(groupId: string) {
    return getGroupReport(useAppStore().uow(), groupId);
  }

  return { fetch };
});
