import type { SqlExecutor } from '@/database/sql-executor';
import type { Repositories, UnitOfWork } from '../interfaces';
import { SqliteActivityRepository } from './activity-repository';
import { SqliteCategoryRepository } from './category-repository';
import { SqliteExpenseRepository } from './expense-repository';
import { SqliteGroupRepository } from './group-repository';
import { SqliteMemberRepository } from './member-repository';
import { SqliteSettlementRepository } from './settlement-repository';

export function createSqliteRepositories(db: SqlExecutor): Repositories {
  return {
    groups: new SqliteGroupRepository(db),
    members: new SqliteMemberRepository(db),
    expenses: new SqliteExpenseRepository(db),
    settlements: new SqliteSettlementRepository(db),
    activity: new SqliteActivityRepository(db),
    categories: new SqliteCategoryRepository(db),
  };
}

/** Unit of work over one SQLite connection. Writes go through `transaction`. */
export function createSqliteUnitOfWork(db: SqlExecutor): UnitOfWork {
  return {
    repositories: createSqliteRepositories(db),
    transaction: (work) => db.transaction((tx) => work(createSqliteRepositories(tx))),
  };
}
