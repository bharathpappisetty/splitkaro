# SplitKaro — Technical Architecture and Stack Specification

**Document type:** Technical architecture / implementation specification  
**Version:** 1.0  
**Status:** Baseline for implementation  
**Target:** Android application, offline-first, no backend

## 1. Technical objectives

- Reuse a modern Vue/TypeScript frontend stack.
- Package the application for Android without building a separate native UI.
- Persist all business data locally using SQLite.
- Keep financial calculations deterministic, independently testable and framework-agnostic.
- Avoid recurring server, database-hosting and backend maintenance costs.
- Support reliable local backup and restore.

## 2. Approved stack

| Layer | Technology | Responsibility |
|---|---|---|
| UI framework | Vue 3 | Component-based UI |
| UI toolkit | Quasar Framework | Android-friendly responsive UI components and layout |
| Language | TypeScript | Static typing and maintainability |
| State | Pinia | UI/application state and orchestration |
| Mobile runtime | Capacitor | Package web app as Android app and bridge native capabilities |
| Database | SQLite | Local persistent relational storage |
| SQLite integration | `@capacitor-community/sqlite` or a currently maintained compatible Capacitor SQLite plugin | Native SQLite access |
| Routing | Vue Router (Quasar-integrated) | Navigation |
| Charts | Apache ECharts (P1) | Reports and analytics |
| PDF | jsPDF or another maintained browser-compatible PDF library (P1) | Human-readable exports |
| Unit/component tests | Vitest | Domain and UI tests |
| E2E tests | Playwright | Browser-level workflows; supplement with Android emulator/device tests |
| UUID | `crypto.randomUUID()` where supported, otherwise a maintained UUID library | Stable record identifiers |
| Date | Native `Date` plus a small tested date utility or a maintained date library if needed | Date handling |
| Money | Integer minor units plus decimal-safe calculation utilities | Financial precision |
| Android build | Android Studio / Android SDK / Gradle via Capacitor | APK/AAB builds |
| Distribution | Google Play Console | Store release |

Pin compatible dependency versions and check plugin maintenance/compatibility with the selected Capacitor major version before implementation. Do not assume an old plugin version is compatible with the latest Capacitor.

## 3. Architecture

Use a layered architecture:

```text
Vue / Quasar Pages and Components
              |
              v
Pinia Stores / Application Use Cases
              |
              v
Domain Layer (pure TypeScript)
  - Entities and value objects
  - Expense split calculator
  - Balance calculator
  - Settlement suggestion engine
  - Validation and invariants
              |
              v
Repository Interfaces
              |
              v
SQLite Repository Implementations
              |
              v
Capacitor SQLite Plugin / Android SQLite
```

### 3.1 Dependency rules

- Domain code must not import Vue, Quasar, Pinia, Capacitor or SQLite.
- UI components must not issue SQL directly.
- Pinia stores coordinate application workflows; they must not contain core financial algorithms.
- Repositories implement persistence interfaces.
- Database migrations are versioned and repeatable.
- All financial writes spanning multiple tables use a database transaction.
- Keep backup serialization separate from database repository implementation.

## 4. Suggested project structure

```text
splitkaro/
  src/
    boot/
      database.ts
    components/
      common/
      groups/
      members/
      expenses/
      balances/
      settlements/
    layouts/
      MainLayout.vue
    pages/
      SplashPage.vue
      OnboardingPage.vue
      DashboardPage.vue
      GroupsPage.vue
      GroupDetailsPage.vue
      MembersPage.vue
      ExpensesPage.vue
      AddExpensePage.vue
      ExpenseDetailsPage.vue
      BalancesPage.vue
      SettlementsPage.vue
      ActivityPage.vue
      ReportsPage.vue
      BackupPage.vue
      SettingsPage.vue
    router/
    stores/
      group.store.ts
      member.store.ts
      expense.store.ts
      settlement.store.ts
      settings.store.ts
    domain/
      models/
      value-objects/
      calculations/
        split-calculator.ts
        balance-calculator.ts
        settlement-suggester.ts
      validators/
      services/
    application/
      use-cases/
      dto/
    repositories/
      interfaces/
      sqlite/
    database/
      migrations/
      schema/
    utils/
      money.ts
      currency.ts
      date.ts
      uuid.ts
      errors.ts
    css/
      tokens.scss
      app.scss
  tests/
    unit/
    integration/
    component/
    e2e/
  android/
  package.json
  capacitor.config.ts
  quasar.config.ts
  README.md
```

The agent may adjust exact folders to the generated Quasar project conventions, but must preserve the architectural boundaries.

## 5. Data model

Use UUID primary keys. Store timestamps in a consistent UTC representation (for example ISO-8601 UTC text or integer epoch milliseconds) and convert to local time for display.

### 5.1 Tables

**app_settings**
- `key` TEXT PRIMARY KEY
- `value` TEXT NOT NULL
- `updated_at` TEXT NOT NULL

**groups**
- `id` TEXT PRIMARY KEY
- `name` TEXT NOT NULL
- `description` TEXT NULL
- `icon` TEXT NULL
- `currency_code` TEXT NOT NULL
- `status` TEXT NOT NULL CHECK (`status` IN ('active','archived'))
- `start_date` TEXT NULL
- `end_date` TEXT NULL
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL

**members**
- `id` TEXT PRIMARY KEY
- `group_id` TEXT NOT NULL REFERENCES groups(id)
- `name` TEXT NOT NULL
- `phone` TEXT NULL
- `avatar_ref` TEXT NULL
- `role` TEXT NOT NULL CHECK (`role` IN ('manager','participant'))
- `status` TEXT NOT NULL CHECK (`status` IN ('active','inactive'))
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL

**categories**
- `id` TEXT PRIMARY KEY
- `name` TEXT NOT NULL
- `icon` TEXT NULL
- `color` TEXT NULL
- `is_default` INTEGER NOT NULL DEFAULT 0
- `status` TEXT NOT NULL CHECK (`status` IN ('active','archived'))
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL

**expenses**
- `id` TEXT PRIMARY KEY
- `group_id` TEXT NOT NULL REFERENCES groups(id)
- `category_id` TEXT NULL REFERENCES categories(id)
- `description` TEXT NOT NULL
- `amount_minor` INTEGER NOT NULL CHECK (`amount_minor` > 0)
- `split_method` TEXT NOT NULL CHECK (`split_method` IN ('equal','percentage','exact','shares'))
- `expense_date` TEXT NOT NULL
- `notes` TEXT NULL
- `status` TEXT NOT NULL CHECK (`status` IN ('active','deleted'))
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL
- `deleted_at` TEXT NULL

**expense_payers**
- `id` TEXT PRIMARY KEY
- `expense_id` TEXT NOT NULL REFERENCES expenses(id)
- `member_id` TEXT NOT NULL REFERENCES members(id)
- `amount_minor` INTEGER NOT NULL CHECK (`amount_minor` > 0)
- UNIQUE (`expense_id`, `member_id`)

**expense_splits**
- `id` TEXT PRIMARY KEY
- `expense_id` TEXT NOT NULL REFERENCES expenses(id)
- `member_id` TEXT NOT NULL REFERENCES members(id)
- `amount_minor` INTEGER NOT NULL CHECK (`amount_minor` >= 0)
- `input_value` TEXT NULL
- `input_unit` TEXT NULL
- UNIQUE (`expense_id`, `member_id`)

**settlements**
- `id` TEXT PRIMARY KEY
- `group_id` TEXT NOT NULL REFERENCES groups(id)
- `from_member_id` TEXT NOT NULL REFERENCES members(id)
- `to_member_id` TEXT NOT NULL REFERENCES members(id)
- `amount_minor` INTEGER NOT NULL CHECK (`amount_minor` > 0)
- `settlement_date` TEXT NOT NULL
- `payment_method` TEXT NOT NULL CHECK (`payment_method` IN ('cash','bank','upi','other'))
- `notes` TEXT NULL
- `status` TEXT NOT NULL CHECK (`status` IN ('active','reversed'))
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL
- `reversed_at` TEXT NULL
- `reversal_reason` TEXT NULL
- CHECK (`from_member_id` <> `to_member_id`)

**activity_log** (recommended for audit/history)
- `id` TEXT PRIMARY KEY
- `group_id` TEXT NULL REFERENCES groups(id)
- `event_type` TEXT NOT NULL
- `entity_type` TEXT NOT NULL
- `entity_id` TEXT NULL
- `summary` TEXT NOT NULL
- `metadata_json` TEXT NULL
- `created_at` TEXT NOT NULL

### 5.2 Important relational validation

SQLite foreign keys must be enabled on every connection. In addition to schema constraints, repository/domain validation must ensure:
- Every payer and split member belongs to the same group as the expense.
- Both settlement members belong to the settlement group.
- Expense payer sum equals expense amount.
- Expense split sum equals expense amount.
- Group currency is valid and stable once transactions exist.
- No duplicate payer/split member row per expense.
- No cross-group references.

Use composite foreign keys or repository-level validation where necessary to enforce same-group membership. Do not rely on UI validation alone.

## 6. Money and calculation engine

### 6.1 Storage rule

Use integer minor units for all persisted monetary values. Never use JavaScript `number` floating-point values as the authoritative stored money representation.

Examples:
- INR ₹100.00 -> `10000` paise.
- INR ₹1,250.50 -> `125050` paise.

Currency precision must be metadata-driven; not every currency has two minor-unit decimals.

### 6.2 Domain API suggestions

```ts
type SplitMethod = 'equal' | 'percentage' | 'exact' | 'shares';

interface PayerInput {
  memberId: string;
  amountMinor: bigint;
}

interface SplitParticipantInput {
  memberId: string;
  inputValue?: string;
}

interface SplitAllocation {
  memberId: string;
  amountMinor: bigint;
}

function calculateSplit(
  totalMinor: bigint,
  method: SplitMethod,
  participants: SplitParticipantInput[]
): SplitAllocation[];

function calculateMemberBalances(
  expenses: ExpenseWithPayersAndSplits[],
  settlements: Settlement[]
): Map<string, bigint>;

function suggestSettlements(
  balances: Map<string, bigint>
): SettlementSuggestion[];
```

The agent may use `number` safely for bounded integer minor units if platform limits are explicitly validated, but `bigint` is preferable for domain arithmetic where practical. Convert to/from SQLite integer values carefully because SQLite and JavaScript integer ranges differ. Document the chosen maximum supported amount and reject values outside it.

### 6.3 Balance formula

For each member:

`balance = paid - owed + settlements_sent - settlements_received`

- Positive balance means the member should receive money.
- Negative balance means the member owes money.
- Zero means settled.

A settlement from A to B reduces A's debt (increases A's net position) and reduces B's receivable; use the formula consistently and verify with unit tests.

### 6.4 Rounding policy

- Equal split: allocate quotient to all; distribute remaining minor units in stable participant order.
- Percentage: calculate using decimal-safe arithmetic; round to minor units and distribute residual units deterministically so the sum is exact.
- Shares: same deterministic residual allocation after proportional calculation.
- Exact: require user-entered minor-unit amounts to sum exactly.
- Persist the final allocations, not just the input percentages/shares.

The stable ordering rule must be documented (for example participant selection order or stable member UUID order). Do not allow random ordering to change who receives the rounding unit.

### 6.5 Settlement suggestion algorithm

Implement a deterministic debtor-creditor matching algorithm:
- Debtors: negative balances.
- Creditors: positive balances.
- Match the next debtor and creditor for the minimum absolute outstanding amount.
- Reduce both outstanding values.
- Continue until all balances are zero.

Before suggesting, assert the sum of balances is zero. If not, return a domain integrity error rather than silently hiding the discrepancy.

## 7. Application use cases

Implement use cases (names illustrative):
- `CreateGroup`
- `UpdateGroup`
- `ArchiveGroup`
- `AddMember`
- `UpdateMember`
- `DeactivateMember`
- `CreateExpense`
- `UpdateExpense`
- `SoftDeleteExpense`
- `RestoreExpense`
- `GetGroupBalances`
- `GetSettlementSuggestions`
- `RecordSettlement`
- `ReverseSettlement`
- `GetGroupActivity`
- `ExportGroupBackup`
- `ExportFullBackup`
- `ValidateBackup`
- `RestoreBackup`

A use case should validate inputs, invoke domain logic, persist through repositories and return a typed result/error. Multi-table writes must be transactional.

## 8. Database and migration strategy

- Initialize SQLite during app startup.
- Enable foreign key enforcement.
- Maintain a schema version.
- Apply ordered migrations once.
- Make migrations safe to retry or detect already-applied versions.
- Keep migration scripts in source control.
- Use transactions for schema changes where supported.
- Test upgrades from every released schema version.
- Do not drop or recreate the database as a shortcut during normal app upgrades.

## 9. Backup format

Use versioned JSON as the canonical restorable format.

Example high-level structure:

```json
{
  "format": "splitkaro-backup",
  "formatVersion": 1,
  "exportedAt": "2026-12-12T12:00:00.000Z",
  "scope": "group",
  "data": {
    "groups": [],
    "members": [],
    "categories": [],
    "expenses": [],
    "expensePayers": [],
    "expenseSplits": [],
    "settlements": [],
    "activityLog": []
  }
}
```

Requirements:
- Validate every record and relationship before writing.
- Reject unsupported future format versions.
- Detect duplicate IDs and define merge conflict behavior.
- Restore inside one transaction.
- Roll back all inserts/updates if any validation or persistence step fails.
- Do not restore app-specific settings from a group-only backup unless explicitly intended.
- Keep backup serialization versioned independently from SQLite schema version.

## 10. Testing strategy

### 10.1 Unit tests (Vitest)

Test:
- Equal split, including indivisible minor units.
- Percentage split, valid/invalid totals and rounding.
- Exact split validation.
- Shares split.
- Multiple payers.
- Selected participants.
- Balance calculation.
- Partial and full settlements.
- Settlement reversal.
- Expense edit/delete/restore effects.
- Archived/inactive member behavior.
- Currency precision and amount bounds.

### 10.2 Property-based / invariant tests

For thousands of generated valid scenarios where practical:
- Sum of payer contributions equals expense total.
- Sum of allocations equals expense total.
- Sum of group member balances equals zero.
- Applying all suggested settlements clears balances.
- Reversing a settlement restores the pre-settlement balances.
- Soft-deleting an expense removes exactly its financial impact.
- Restoring it reinstates exactly that impact.

A property-testing library such as fast-check may be used.

### 10.3 SQLite integration tests

Test:
- Create group/member/expense and reload from database.
- Atomic expense creation with payer and split child rows.
- Rollback if any child insert fails.
- Edit expense without duplicate rows.
- Soft-delete and restore.
- Record and reverse settlement.
- Foreign-key enforcement.
- Backup export/import round trip.
- Invalid restore rollback.
- Migration from previous schema version.

### 10.4 UI / E2E tests

Use Playwright for web-rendered workflows:
- Onboarding and group creation.
- Add members.
- Add expense for every split method.
- Validation and rounding display.
- Balances and settlement flow.
- Backup/restore user journey where browser environment supports it.

Because the production target is Android with a native SQLite plugin, also run integration tests on Android emulator and at least one physical Android device. Browser E2E alone does not prove native SQLite plugin behavior.

## 11. Security and privacy

- No backend credentials or API secrets should exist in the app.
- Do not transmit group data to a server in V1.
- Use platform file APIs and scoped storage patterns for backup files.
- Validate imported backup files as untrusted input.
- Avoid logging personal notes, phone numbers or full financial records in production logs.
- Consider Android app lock/biometrics as a later feature.
- If encryption is implemented, use a maintained cryptographic library and secure key storage; do not invent cryptography.

## 12. Build and release

### 12.1 Initial project setup

The coding agent should first inspect the available Node/npm/Java/Android SDK environment and choose versions compatible with the selected Quasar and Capacitor releases.

Illustrative setup commands:

```bash
npm create quasar@latest splitkaro
cd splitkaro

npm install pinia
npm install @capacitor/core
npm install -D @capacitor/cli

npx cap init SplitKaro com.splitkaro.app
npm install @capacitor/android
npx cap add android

# Add and configure a maintained Capacitor SQLite plugin.
# Then build the Quasar web app and sync native assets:
quasar build
npx cap sync android
npx cap open android
```

These commands are a starting point, not a promise that every package/version prompt will be identical. The agent must verify current Quasar/Capacitor compatibility and configure the SQLite plugin before considering persistence complete.

### 12.2 Android release

- Configure application ID/package name, app name, icons and splash screen.
- Test Android back navigation and keyboard behavior.
- Test airplane mode and app process termination.
- Generate a signed Android App Bundle (AAB) for Google Play.
- Keep signing keys and Play credentials out of source control.
- Test backup/restore on a real device before production release.
- Provide privacy policy and store listing consistent with actual offline data handling.

## 13. Implementation phases

1. **Foundation:** Quasar/Vue/TypeScript/Pinia, theme tokens, navigation, Capacitor shell.
2. **Persistence:** SQLite plugin, connection lifecycle, migrations, repositories.
3. **Domain core:** money utilities, split calculators, validators and invariant tests.
4. **Groups and members:** CRUD, archive and deactivation behavior.
5. **Expenses:** payer editor, split methods, allocation preview, atomic persistence.
6. **Balances and settlements:** balance engine, suggestions, record/reverse settlements.
7. **History and backup:** activity log, group/full JSON backup and restore.
8. **Reports and polish:** P1 charts/exports, accessibility, responsive refinements.
9. **Android QA and release:** emulator/device testing, signed AAB and Play Console preparation.

## 14. Coding-agent execution rules

- Read all three handover documents before coding.
- Treat the PRD as the functional source of truth and the UX specification as the screen behavior baseline.
- Implement and test the domain calculation engine before wiring the expense UI.
- Do not introduce a backend, cloud database, authentication or network dependency without explicit approval.
- Do not store monetary values as floating-point.
- Do not put SQL or financial calculations inside Vue components.
- Do not silently change split, rounding, balance or settlement rules.
- Keep migrations, tests and documentation in the repository.
- At the end of each phase, report files changed, tests run, results, known gaps and next steps.
- If a requirement is ambiguous or contradictory, stop and ask a focused question rather than making an unreviewed financial assumption.
