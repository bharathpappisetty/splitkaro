# SplitKaro — Product Requirements Document (PRD)

**Document type:** Product requirements  
**Version:** 1.0  
**Status:** Baseline for implementation  
**Product:** SplitKaro  
**Platform:** Android first  
**Product model:** Offline-first, single-device group expense manager

## 1. Product overview

SplitKaro is an offline-first group expense splitter for families, friends, colleagues, travellers, roommates and other groups that share costs. A local group manager records members, expenses, contributions, expense allocations and settlements. The app calculates each member's net position and proposes practical payments to settle outstanding balances.

SplitKaro is a group expense accounting tool, not a personal budgeting application, payment processor or social network.

### 1.1 Product vision

Make shared expenses easy to record, transparent to understand and straightforward to settle—without requiring accounts, internet access or a hosted backend.

### 1.2 Target users

- Families managing household or holiday expenses.
- Friends sharing outings, events and trips.
- Travel groups splitting accommodation, transport and meals.
- Roommates sharing recurring household costs.
- Colleagues managing team meals, gifts and work outings.
- Any group where one trusted person records the group's transactions.

### 1.3 V1 operating model

- One device has the authoritative local copy of the data.
- The device owner / group creator is the local manager.
- Members are records in a group; they do not need SplitKaro accounts.
- No registration, login, backend, cloud database or multi-device synchronisation in V1.
- The core application must work fully offline.
- Multiple independent groups can exist on the same device.
- Each group uses exactly one currency in V1.
- Group backups and complete application backups are supported.

## 2. Goals and success criteria

### 2.1 Goals

1. Create and manage multiple groups.
2. Add, deactivate and manage group members.
3. Record expenses with one or more payers.
4. Split an expense using equal, percentage, exact-amount or shares-based allocation.
5. Show accurate balances for every member.
6. Suggest practical settlement transfers.
7. Record full and partial settlements.
8. Preserve financial history through reversible deletion and explicit reversals.
9. Export and restore data without a server.
10. Provide a polished light and dark user experience.

### 2.2 Success criteria

- Users can create a group and add members without internet access.
- Users can record an expense and see its allocation and balance impact immediately.
- All expense payer totals and split allocation totals reconcile exactly to the expense total.
- The sum of all member balances in a group is always zero.
- Suggested settlements clear all outstanding balances when recorded in full, subject to rounding rules.
- Deleted expenses can be restored and do not continue affecting balances while deleted.
- A valid backup can be restored with relationships intact.
- No financial amount is stored using binary floating-point as the authoritative value.

## 3. Scope

### 3.1 V1 — P0 requirements

| ID | Capability | Requirement |
|---|---|---|
| FR-001 | Dashboard | Show active groups, recent activity and group-level summary information. Never add amounts across different currencies into one misleading total. |
| FR-002 | Group management | Create, view, edit, archive, unarchive and delete groups with safe confirmation. |
| FR-003 | Member management | Add, edit, activate and deactivate members. Preserve members referenced by financial history. |
| FR-004 | Expense management | Create, view, edit, soft-delete and restore expenses. |
| FR-005 | Multiple payers | One expense can be paid by multiple members, with each contribution explicitly recorded. |
| FR-006 | Flexible splitting | Support equal, percentage, exact amount and shares-based splits. |
| FR-007 | Participant selection | Split among all active members or a selected subset. |
| FR-008 | Balances | Calculate per-member net balances from expenses and settlements. |
| FR-009 | Settlement suggestions | Generate debtor-to-creditor payment suggestions from current balances. |
| FR-010 | Settlements | Record full or partial payments, view history and explicitly reverse/cancel an incorrect settlement. |
| FR-011 | Activity | Show a chronological history of important group actions and financial changes. |
| FR-012 | Local persistence | Persist all core data in SQLite and support app restarts without data loss. |
| FR-013 | Backup/restore | Export/import a complete app backup and an individual group backup. |
| FR-014 | Settings | Support light/dark theme and backup-related settings. |
| FR-015 | Offline | All P0 workflows must work without network connectivity. |

### 3.2 V1 — P1 requirements

- Group and member reports.
- Category spending summaries and charts.
- Search, filtering and sorting of expenses.
- Custom expense categories.
- CSV and human-readable PDF reports.
- Group icons and optional group dates.
- More detailed activity filters.

### 3.3 Explicitly out of scope for V1

- User registration, login or identity provider integration.
- Cloud database, hosted backend or mandatory internet connectivity.
- Multi-device live collaboration or automatic synchronisation.
- Invites and member accounts.
- Payment gateway, UPI collection or actual money transfer.
- Multi-currency expenses inside one group or automatic exchange-rate conversion.
- Subscription billing and premium entitlement infrastructure.
- Receipt OCR and automatic expense extraction.
- Cross-device cloud backup (may be considered later as an optional feature).

## 4. Functional requirements

### 4.1 Groups

A group represents a shared-expense ledger.

Required fields:
- `id`: UUID.
- `name`: required, non-empty.
- `description`: optional.
- `icon`: optional identifier.
- `currency_code`: required ISO 4217 currency code.
- `status`: active or archived.
- `start_date`, `end_date`: optional.
- `created_at`, `updated_at`.

Rules:
1. A group must have at least one member.
2. The creator is added as the first member and is the initial manager.
3. A device can contain multiple groups.
4. An archived group remains visible and its history remains accessible. Treat it as read-only by default; provide an explicit unarchive action before new transactions.
5. Deleting a group must require confirmation and a clear explanation of its impact. Prefer archive over deletion.
6. Never silently discard a group's financial history.
7. Do not combine balances or totals across groups with different currencies.

### 4.2 Members

Required fields:
- `id`: UUID.
- `group_id`: UUID.
- `name`: required.
- `phone`: optional.
- `avatar_ref`: optional.
- `role`: manager or participant.
- `status`: active or inactive.
- `created_at`, `updated_at`.

Rules:
1. Members do not require accounts or phone verification.
2. A member with financial history must be deactivated, not physically deleted.
3. Historical transactions must retain their member references and display names.
4. Inactive members are excluded from new expense participant selection by default.
5. Historical expenses and settlements involving inactive members remain visible.
6. The local group manager controls group records in V1.

### 4.3 Expenses

Required fields:
- `id`, `group_id`, `category_id`.
- `description`: required.
- `amount_minor`: positive integer.
- `currency_code`: inherited from group; may be stored redundantly for export clarity but must match the group.
- `split_method`: equal, percentage, exact or shares.
- `expense_date`.
- `notes`: optional.
- `status`: active or deleted.
- `created_at`, `updated_at`, `deleted_at`.

Each expense has:
- One or more payer rows.
- One or more allocation/split rows.

Rules:
1. Amount must be greater than zero.
2. At least one payer and one participant are required.
3. All payer and participant members must belong to the same group.
4. Sum of payer contributions must equal the expense amount exactly.
5. Sum of participant allocations must equal the expense amount exactly.
6. Payer contribution and participant allocation values must be positive, except where a specifically documented zero-allocation policy is implemented. Prefer excluding zero allocations.
7. Editing an expense replaces its current payer/allocation detail atomically.
8. Soft-deleted expenses do not contribute to balances or reports.
9. Restoring an expense revalidates its relationships and totals before it affects balances again.
10. Deletion must be reversible. Do not hard-delete financial records during ordinary user workflows.

### 4.4 Expense payers

An expense may be funded by multiple members.

Each payer row contains:
- `id`.
- `expense_id`.
- `member_id`.
- `amount_minor`.

Rules:
- The same member should not appear more than once for a single expense; combine their contributions in the UI or repository.
- Each contribution must be positive.
- The sum must equal the expense amount.
- The UI must make it clear who paid how much.

### 4.5 Expense splits

Supported methods:

**Equal**
- Divide the total equally among selected participants.
- Allocate indivisible minor units deterministically.

**Percentage**
- User enters a percentage for each participant.
- Percentages must total exactly 100% within the chosen input precision/tolerance policy.
- Convert to minor units using deterministic rounding and remainder distribution.

**Exact amount**
- User enters the amount owed by each participant.
- Allocations must total exactly the expense amount.

**Shares**
- User assigns a positive share weight to each participant.
- Allocation is proportional to the total shares.
- Example: two adults at 2 shares each and two children at 1 share each produce 6 total shares.

Common rules:
- The expense total must be allocated fully.
- Only selected active members can participate in a new expense by default.
- The payer and participant lists are independent; a payer does not have to be a participant and a participant does not have to be a payer.
- Persist both the split method/input metadata and the final calculated minor-unit allocation.
- Rounding must be deterministic and tested.

### 4.6 Balances

For each member:

`net_balance = total_paid - total_owed + settlements_sent - settlements_received`

Interpretation:
- Positive: member should receive money.
- Negative: member owes money.
- Zero: member is settled.

Rules:
1. Derive balances from active expenses and valid settlements; do not treat a cached balance as the source of truth.
2. Soft-deleted expenses are excluded.
3. Reversed/cancelled settlements are excluded from the effective settlement total, while their audit history remains visible.
4. The sum of all member net balances in a group must equal zero.
5. Use integer minor units throughout calculations.

### 4.7 Settlement suggestions

Generate a practical set of debtor-to-creditor transfers:
1. Identify members with negative balances (debtors).
2. Identify members with positive balances (creditors).
3. Match a debtor with a creditor for the smaller outstanding amount.
4. Reduce both outstanding amounts and continue until all are zero.
5. Use deterministic ordering so the same input produces the same suggestions.

The greedy approach is acceptable for V1. It is practical but is not guaranteed to produce the mathematically minimum number of transfers in every possible case.

Suggested transfers are recommendations only. They must not be recorded as paid until the manager explicitly records the settlement.

### 4.8 Settlements

Required fields:
- `id`, `group_id`.
- `from_member_id`, `to_member_id`.
- `amount_minor`.
- `settlement_date`.
- `payment_method`: cash, bank, UPI or other.
- `notes`: optional.
- `status`: active or reversed/cancelled.
- `created_at`, `updated_at`, `reversed_at`.

Rules:
1. Sender and receiver must be different members in the same group.
2. Amount must be positive.
3. Support partial settlements.
4. Record only payments that actually happened; do not imply that SplitKaro moves money.
5. Do not automatically delete settlements when an expense is edited.
6. If a settlement becomes inconsistent with the latest balances, retain it and show the resulting outstanding position.
7. Reverse an incorrect settlement through an explicit action with confirmation and audit history; do not erase it.

### 4.9 Categories

Default categories:
- Food
- Accommodation
- Transport
- Fuel
- Entertainment
- Shopping
- Refreshments
- Medical
- Other

Support custom categories in P1. Category fields: ID, name, icon, optional color, default/custom indicator and active status. Existing expenses must retain a valid category reference or a safe historical label if a category is archived.

### 4.10 Activity history

Show meaningful events such as:
- Group created/updated/archived.
- Member added/updated/deactivated.
- Expense created/edited/deleted/restored.
- Settlement recorded/reversed.
- Backup exported/imported where appropriate.

Activity entries should include timestamp, group, event type, affected record and a concise human-readable summary. Do not expose internal UUIDs as the primary UI label.

### 4.11 Backup and restore

Support:
1. Full application backup.
2. Individual group export/backup.
3. Restorable structured JSON format.
4. Human-readable PDF and CSV exports may be implemented as P1.

Backup requirements:
- Include a format version and export timestamp.
- Include all required related records and stable IDs.
- Validate schema version, IDs, references, currency codes and financial invariants before restore.
- Support merge or replace choices where applicable; explain consequences clearly.
- Never overwrite existing data without explicit confirmation.
- Perform restore in a database transaction; on failure, roll back completely.
- Report the number of groups, members, expenses and settlements restored.
- Consider optional password-based encryption, but do not invent a weak custom cryptographic scheme. If implemented, use a well-reviewed library and authenticated encryption.

## 5. Currency and monetary precision

- One currency per group in V1.
- Use ISO 4217 currency codes.
- Store amounts as integer minor units, not JavaScript floating-point numbers or SQLite `REAL`.
- Do not assume every currency has two decimal places. Resolve minor-unit precision from a maintained currency metadata source/table.
- INR example: ₹100.00 is stored as `10000` paise.
- Use decimal-safe arithmetic for percentage and shares calculations, then convert to integer minor units.
- Define and test deterministic remainder allocation. For equal ₹100 split among 3 people: ₹33.34, ₹33.33 and ₹33.33, with the extra minor unit assigned consistently by a documented stable rule.

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| Offline | All P0 features operate without network access. |
| Data integrity | Financial writes use SQLite transactions and enforce reconciliation invariants. |
| Privacy | No user account or remote data transfer is required for core operation. |
| Reliability | App restart, process termination and device restart must not corrupt committed data. |
| Performance | Typical dashboard and group screens should load promptly (target under ~1 second for ordinary personal/group datasets). |
| Accessibility | Labels, contrast, touch targets and screen-reader semantics must be considered. |
| Responsive UI | Support common Android phone sizes and tablets. |
| Themes | Light and dark themes. |
| Maintainability | Domain calculations must be independent of UI framework and database implementation. |
| Recoverability | Backup/restore must be validated and transactional. |
| Security | Protect local data from accidental exposure; consider optional app lock as a later enhancement. |

## 7. Acceptance test scenarios

1. Create a group with INR currency and add four members.
2. Record an equal split expense with one payer; verify payer total and split total equal the expense.
3. Record an expense funded by two payers; verify both contributions and balances.
4. Split an expense by percentages; reject invalid percentages and reconcile rounding.
5. Split an expense by exact amounts; reject totals that do not match.
6. Split by shares; verify proportional allocations and exact total.
7. Select only some group members as participants.
8. Edit an expense and verify balances are recalculated without duplicate rows.
9. Soft-delete and restore an expense; verify balance impact is removed and restored.
10. Deactivate a member with history; verify historical data remains intact.
11. Generate settlement suggestions and verify all suggestions reconcile to current balances.
12. Record a partial settlement and verify remaining balances.
13. Reverse a settlement and verify the prior financial position is restored.
14. Verify group balance sum is always zero after every valid operation.
15. Export a group backup, import it into a clean app and verify all relationships and balances.
16. Attempt invalid/corrupt restore; verify no partial data is committed.
17. Use the app with airplane mode enabled.
18. Verify dashboard totals are not summed across different currencies.

## 8. Product decisions frozen for V1

- Audience: general-purpose, not limited to travellers or roommates.
- Manager model: one local group manager/device owner; no multi-user sync.
- Experience: premium fintech-style interface.
- Product name: SplitKaro (working name; verify name/store availability before public release).
- Currency: one currency per group.
- Deletion: soft delete/reversible history.
- Adult/child splitting: supported through configurable shares weights, not hard-coded age rules.
- Backup: full application and individual group backup.
- Themes: light and dark.

## 9. Delivery guidance for the coding agent

- Implement the domain and financial calculation tests before polishing screens.
- Do not invent cloud services, authentication or backend dependencies.
- Treat this PRD as the functional source of truth. If an ambiguity blocks implementation, raise it explicitly rather than silently changing a financial rule.
- Keep all P0 acceptance scenarios automated where practical.
