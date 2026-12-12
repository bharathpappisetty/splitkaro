import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  createExpense,
  getExpenseDetail,
  listCategories,
  listExpenseDetails,
  restoreExpense,
  softDeleteExpense,
  updateExpense,
  type ExpenseInput,
} from '@/application/expense-management';
import type { ExpenseDetail } from '@/repositories/interfaces';
import { useAppStore } from './app.store';

export const useExpensesStore = defineStore('expenses', () => {
  const expenses = ref<ExpenseDetail[]>([]);

  async function loadForGroup(
    groupId: string,
    options: { includeDeleted?: boolean } = {},
  ): Promise<void> {
    expenses.value = await listExpenseDetails(useAppStore().uow(), groupId, options);
  }

  async function fetch(expenseId: string): Promise<ExpenseDetail> {
    return getExpenseDetail(useAppStore().uow(), expenseId);
  }

  async function categories() {
    return listCategories(useAppStore().uow());
  }

  async function create(groupId: string, input: ExpenseInput) {
    return createExpense(useAppStore().uow(), groupId, input);
  }

  async function update(expenseId: string, input: ExpenseInput) {
    return updateExpense(useAppStore().uow(), expenseId, input);
  }

  async function softDelete(expenseId: string): Promise<void> {
    await softDeleteExpense(useAppStore().uow(), expenseId);
  }

  async function restore(expenseId: string): Promise<void> {
    await restoreExpense(useAppStore().uow(), expenseId);
  }

  return { expenses, loadForGroup, fetch, categories, create, update, softDelete, restore };
});
