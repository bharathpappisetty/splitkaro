import type { SqlExecutor } from '@/database/sql-executor';
import type {
  ActivityRepository,
  ExpenseRepository,
  GroupRepository,
  MemberRepository,
  SettlementRepository,
} from '../interfaces';
import { SqliteActivityRepository } from './activity-repository';
import { SqliteExpenseRepository } from './expense-repository';
import { SqliteGroupRepository } from './group-repository';
import { SqliteMemberRepository } from './member-repository';
import { SqliteSettlementRepository } from './settlement-repository';

export interface Repositories {
  groups: GroupRepository;
  members: MemberRepository;
  expenses: ExpenseRepository;
  settlements: SettlementRepository;
  activity: ActivityRepository;
}

export function createSqliteRepositories(db: SqlExecutor): Repositories {
  return {
    groups: new SqliteGroupRepository(db),
    members: new SqliteMemberRepository(db),
    expenses: new SqliteExpenseRepository(db),
    settlements: new SqliteSettlementRepository(db),
    activity: new SqliteActivityRepository(db),
  };
}

export { newId, nowIso } from './mappers';
