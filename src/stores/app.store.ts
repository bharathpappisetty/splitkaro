import { defineStore } from 'pinia';
import { ref } from 'vue';
import { openDatabase } from '@/database/open-database';
import { DatabaseError } from '@/database/database-error';
import { createSqliteUnitOfWork } from '@/repositories/sqlite';
import type { UnitOfWork } from '@/repositories/interfaces';

export type StartupStatus = 'idle' | 'starting' | 'ready' | 'failed';

const FRIENDLY_FAILURE =
  "We couldn't open your local data. Try again. If this keeps happening, restart SplitKaro.";
const WEB_PREVIEW_NOTICE =
  'SplitKaro stores data on your Android device. The browser preview cannot store data yet.';

/** App-wide startup state: opens the local database once and hands out the unit of work. */
export const useAppStore = defineStore('app', () => {
  const status = ref<StartupStatus>('idle');
  const message = ref<string | null>(null);
  let unitOfWork: UnitOfWork | null = null;

  async function start(): Promise<void> {
    if (status.value === 'ready' || status.value === 'starting') return;
    status.value = 'starting';
    message.value = null;
    try {
      unitOfWork = createSqliteUnitOfWork(await openDatabase());
      status.value = 'ready';
    } catch (error) {
      status.value = 'failed';
      message.value =
        error instanceof DatabaseError && error.code === 'UNSUPPORTED_PLATFORM'
          ? WEB_PREVIEW_NOTICE
          : FRIENDLY_FAILURE;
    }
  }

  /** Throws if called before the database is ready. Routing guards prevent that in the app. */
  function uow(): UnitOfWork {
    if (!unitOfWork) throw new Error('The local database is not open yet');
    return unitOfWork;
  }

  return { status, message, start, uow };
});
