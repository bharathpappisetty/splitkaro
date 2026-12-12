import type { ActivityRow, UnitOfWork } from '@/repositories/interfaces';

/** Latest activity, newest first. `groupId` null returns all groups. */
export async function listActivity(
  uow: UnitOfWork,
  groupId: string | null,
  limit = 200,
): Promise<ActivityRow[]> {
  return uow.repositories.activity.listRecent(limit, groupId);
}
