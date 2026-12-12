import type { SqlExecutor } from '@/database/sql-executor';
import type { CategoryRepository, CategoryRow } from '../interfaces';
import { nullable } from './mappers';

type CategoryDbRow = { id: string; name: string; icon: string | null; is_default: number };

export class SqliteCategoryRepository implements CategoryRepository {
  constructor(private readonly db: SqlExecutor) {}

  async listActive(): Promise<CategoryRow[]> {
    const rows = await this.db.query<CategoryDbRow>(
      "SELECT * FROM categories WHERE status = 'active' ORDER BY is_default DESC, name",
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      icon: nullable(row.icon),
      isDefault: row.is_default === 1,
    }));
  }
}
