import type { Migration } from '../migrations';

/** Schema version 1: the tables from docs/03-SplitKaro-Technical-Architecture.md, section 5. */
export const initialSchema: Migration = {
  version: 1,
  name: 'initial schema',
  statements: `
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT NULL,
  icon TEXT NULL,
  currency_code TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'archived')),
  start_date TEXT NULL,
  end_date TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE members (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups(id),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  phone TEXT NULL,
  avatar_ref TEXT NULL,
  role TEXT NOT NULL CHECK (role IN ('manager', 'participant')),
  status TEXT NOT NULL CHECK (status IN ('active', 'inactive')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_members_group ON members(group_id);

CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NULL,
  color TEXT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('active', 'archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE expenses (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups(id),
  category_id TEXT NULL REFERENCES categories(id),
  description TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  split_method TEXT NOT NULL CHECK (split_method IN ('equal', 'percentage', 'exact', 'shares')),
  expense_date TEXT NOT NULL,
  notes TEXT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'deleted')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);
CREATE INDEX idx_expenses_group ON expenses(group_id);

CREATE TABLE expense_payers (
  id TEXT PRIMARY KEY,
  expense_id TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(id),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  UNIQUE (expense_id, member_id)
);
CREATE INDEX idx_expense_payers_expense ON expense_payers(expense_id);

CREATE TABLE expense_splits (
  id TEXT PRIMARY KEY,
  expense_id TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(id),
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  input_value TEXT NULL,
  input_unit TEXT NULL,
  UNIQUE (expense_id, member_id)
);
CREATE INDEX idx_expense_splits_expense ON expense_splits(expense_id);

CREATE TABLE settlements (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups(id),
  from_member_id TEXT NOT NULL REFERENCES members(id),
  to_member_id TEXT NOT NULL REFERENCES members(id),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  settlement_date TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'bank', 'upi', 'other')),
  notes TEXT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'reversed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  reversed_at TEXT NULL,
  reversal_reason TEXT NULL,
  CHECK (from_member_id <> to_member_id)
);
CREATE INDEX idx_settlements_group ON settlements(group_id);

CREATE TABLE activity_log (
  id TEXT PRIMARY KEY,
  group_id TEXT NULL REFERENCES groups(id),
  event_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NULL,
  summary TEXT NOT NULL,
  metadata_json TEXT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_activity_group ON activity_log(group_id, created_at);

INSERT INTO categories (id, name, icon, color, is_default, status, created_at, updated_at) VALUES
  ('cat-food', 'Food', 'restaurant', NULL, 1, 'active', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('cat-accommodation', 'Accommodation', 'hotel', NULL, 1, 'active', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('cat-transport', 'Transport', 'directions_car', NULL, 1, 'active', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('cat-fuel', 'Fuel', 'local_gas_station', NULL, 1, 'active', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('cat-entertainment', 'Entertainment', 'movie', NULL, 1, 'active', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('cat-shopping', 'Shopping', 'shopping_bag', NULL, 1, 'active', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('cat-refreshments', 'Refreshments', 'local_cafe', NULL, 1, 'active', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('cat-medical', 'Medical', 'medical_services', NULL, 1, 'active', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('cat-other', 'Other', 'more_horiz', NULL, 1, 'active', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
`,
};
