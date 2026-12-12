import { defineStore } from 'pinia';
import {
  getGroupBalances,
  listSettlements,
  recordSettlement,
  reverseSettlement,
  type SettlementInput,
} from '@/application/settlement-management';
import { useAppStore } from './app.store';

export const useSettlementsStore = defineStore('settlements', () => {
  async function fetchBalances(groupId: string) {
    return getGroupBalances(useAppStore().uow(), groupId);
  }

  async function fetchHistory(groupId: string) {
    return listSettlements(useAppStore().uow(), groupId);
  }

  async function record(groupId: string, input: SettlementInput) {
    return recordSettlement(useAppStore().uow(), groupId, input);
  }

  async function reverse(settlementId: string, reason: string): Promise<void> {
    await reverseSettlement(useAppStore().uow(), settlementId, reason);
  }

  return { fetchBalances, fetchHistory, record, reverse };
});
