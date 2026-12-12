import { defineStore } from 'pinia';
import { ApplicationError } from '@/application/errors';
import { exportBackup, restoreBackup, type RestoreSummary } from '@/application/backup';
import { useAppStore } from './app.store';

export const useBackupStore = defineStore('backup', () => {
  /** Builds the backup for one group, or for every group when `groupId` is null. */
  async function build(groupId: string | null): Promise<{ fileName: string; contents: string }> {
    const doc = await exportBackup(useAppStore().uow(), groupId);
    const stamp = doc.exportedAt.slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
    const scope = groupId ? 'group' : 'all-groups';
    return {
      fileName: `splitkaro-${scope}-${stamp}.json`,
      contents: JSON.stringify(doc, null, 2),
    };
  }

  /** Parses a picked file and restores it as new groups. */
  async function restoreFromText(text: string): Promise<RestoreSummary> {
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      throw new ApplicationError('VALIDATION', 'This file is not a valid bbnsplit backup');
    }
    return restoreBackup(useAppStore().uow(), raw);
  }

  return { build, restoreFromText };
});
