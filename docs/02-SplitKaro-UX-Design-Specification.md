# SplitKaro — UX and Screen Design Specification

**Document type:** Product / UX design specification  
**Version:** 1.0  
**Status:** Baseline for implementation  
**Design direction:** Premium fintech, approachable, clear and trustworthy

## 1. Experience principles

1. **Clarity before decoration:** Users must understand who paid, who owes and why.
2. **Low-friction entry:** Adding an expense should be fast and require minimal navigation.
3. **Financial transparency:** Always show the split method, participants and calculated allocations before saving.
4. **Trust:** Use clear confirmation for destructive or irreversible-looking actions.
5. **Offline confidence:** Do not show cloud-first patterns or require sign-in.
6. **Consistency:** Use consistent amount formatting, member avatars/initials, status labels and action placement.
7. **Accessible premium UI:** Good contrast, readable typography, generous touch targets and meaningful labels.

## 2. Visual direction

### 2.1 Look and feel

- Modern fintech aesthetic, not a spreadsheet-like utility.
- Clean surfaces, restrained shadows, rounded cards and clear hierarchy.
- Use one strong primary brand color, neutral backgrounds and semantic colors for positive/negative balances.
- Green/positive and red/negative must never be the only way to communicate meaning; pair color with text and/or icons.
- Use tabular numerals for monetary values.
- Avoid excessive gradients, decorative charts and dense dashboards.

### 2.2 Themes

Provide both light and dark themes.

**Light theme**
- Warm or cool neutral page background.
- White or near-white cards.
- Dark primary text and muted secondary text.
- Clear divider and input borders.

**Dark theme**
- Deep neutral background, not pure black by default.
- Elevated surfaces distinguishable from background.
- High-contrast text and accessible semantic colors.

Theme preference should persist locally and apply consistently to all screens.

### 2.3 Typography and spacing

- Use a legible Android-friendly sans-serif font.
- Establish clear hierarchy: page title, section title, card title, body, helper text.
- Monetary values should be visually prominent but not oversized.
- Use a consistent spacing scale (for example 4/8/12/16/24/32 dp).
- Ensure controls are comfortable to use on phones.

### 2.4 Reusable components

Create reusable components for:
- App header and bottom navigation.
- Group card.
- Member avatar/initials.
- Currency-aware amount display.
- Balance status row/card.
- Expense list item.
- Category icon/chip.
- Payer contribution editor.
- Split participant row.
- Split method selector.
- Settlement suggestion row.
- Empty state.
- Confirmation dialog.
- Offline/local-data information label.
- Form validation message.
- Date selector.
- Theme-aware chart wrapper.

## 3. Information architecture

### 3.1 Global navigation

Recommended primary navigation: **Dashboard, Groups, Activity, Reports**. Put Settings behind the profile/avatar or overflow action in the app header rather than squeezing five equally prominent destinations into the bottom bar.

If Reports is not included in the first P0 release, use Dashboard, Groups and Activity as the primary destinations and expose Reports when implemented.

### 3.2 Group navigation

Within a group, provide:
- Overview
- Expenses
- Members
- Balances
- Settlements

Use a tab bar or compact segmented navigation appropriate to the available width. Keep **Add Expense** as a prominent floating action button or primary action on group screens.

### 3.3 Core user journey

1. Open app.
2. Create a group.
3. Choose its currency.
4. Add members.
5. Open group overview.
6. Add expense.
7. Choose payer(s).
8. Choose participants and split method.
9. Review allocations and save.
10. Review balances.
11. Record actual payments from settlement suggestions.
12. Export/backup group when needed.

## 4. Screen-by-screen specification

### SCR-001 — Splash / database initialization

**Purpose:** Start the app and initialize local persistence.

**Elements**
- SplitKaro logo/wordmark.
- Minimal loading indicator.
- Non-technical error state if local database initialization fails.

**Behavior**
- Initialize SQLite and run migrations.
- Load theme and app settings.
- Navigate to onboarding for first launch, otherwise Dashboard.
- Never display a blank screen indefinitely; provide retry and recovery guidance on failure.

### SCR-002 — Onboarding

**Purpose:** Explain the app's local-first model and get the user started.

**Content**
- Short value proposition: split shared expenses and settle up.
- Explain that no account or internet is required for core use.
- Explain that data is stored on this device and should be backed up.
- Primary CTA: Create first group.
- Secondary option: Restore backup, if available from onboarding.

Avoid a lengthy multi-page tutorial. Keep onboarding skippable where possible.

### SCR-003 — Dashboard

**Purpose:** Give a quick overview of the user's groups and recent activity.

**Elements**
- Header with app name and Settings/profile action.
- Greeting or concise title.
- Active group count.
- Group cards showing group name, member count, group currency, total spend and local manager's net balance.
- Recent activity preview.
- Create group action.
- Search/filter if group count warrants it.

**Rules**
- Do not sum totals across different currencies.
- Display currency code/symbol with each amount.
- For multiple currencies, show separate currency summaries or avoid a combined total.
- Empty state: explain how to create the first group.

### SCR-004 — Groups list

**Purpose:** Browse and manage all groups.

**Elements**
- Active and Archived filters.
- Group cards.
- Create group action.
- Search by group name.

**Card content**
- Group name and icon.
- Currency.
- Member count.
- Total active expense amount.
- Manager's net balance.
- Last activity date.

**Actions**
- Open group.
- Edit group.
- Archive/unarchive.
- Delete only through a deliberate confirmation flow.

### SCR-005 — Create / Edit group

**Fields**
- Group name (required).
- Description (optional).
- Icon (optional).
- Currency (required; default can be suggested from device locale but must be confirmed).
- Start/end date (optional).

**Behavior**
- Validate name and currency.
- On creation, create group and first manager member atomically.
- Currency should be treated as immutable once financial transactions exist, unless a carefully designed conversion/migration feature is added later.
- Explain that a group has one currency.

### SCR-006 — Group overview

**Purpose:** Show the financial state and recent activity of one group.

**Elements**
- Group title, currency and status.
- Total active expenses.
- Number of members.
- Current manager's net balance.
- Total amount owed / to be received (clearly label the meaning).
- Recent expenses.
- Recent activity.
- Quick links to members, balances and settlements.
- Prominent Add Expense button.

**Rules**
- All displayed totals use the group's currency.
- Archived group shows read-only state and an Unarchive action.
- Do not show stale or cached financial values as authoritative.

### SCR-007 — Member management

**Elements**
- Member list with initials/avatar.
- Name and role.
- Active/inactive status.
- Optional phone number.
- Add member action.

**Actions**
- Add, edit, deactivate, reactivate.
- Do not physically delete a member with transaction history.
- Explain why a member with history is being deactivated rather than deleted.

### SCR-008 — Add / Edit member

**Fields**
- Name (required).
- Phone (optional).
- Avatar (optional).
- Role (manager/participant, subject to local manager policy).

**Behavior**
- Trim and validate name.
- Prevent accidental duplicate-looking members where practical, but do not block legitimate people with the same name.
- Preserve historical references after edits.

### SCR-009 — Expense list

**Elements**
- Expense rows with description, category, date, amount and payer summary.
- Filters: date range, category, payer, participant and status.
- Search by description.
- Add Expense action.

**Behavior**
- Deleted expenses are hidden by default but available through a Deleted/History filter.
- Sort newest first by default.
- Show currency consistently.

### SCR-010 — Add expense

**Purpose:** Fast and accurate expense capture.

**Recommended form order**
1. Amount.
2. Description.
3. Category.
4. Date.
5. Paid by.
6. Split among.
7. Split method.
8. Notes.
9. Allocation preview and Save.

**Payer editor**
- Default to the local manager/current member as payer where appropriate, but allow changes.
- Support multiple payer rows.
- Each payer selects a member and enters contribution amount.
- Show total paid and remaining amount.
- Prevent duplicate payer rows for the same member or merge them.

**Participant editor**
- Default selection may be all active members.
- Allow selecting/deselecting individuals.
- Show selected participant count.

**Split method selector**
- Equal
- Percentage
- Exact amount
- Shares

**Live allocation preview**
- Show each participant's name and allocated amount.
- Show total allocated and remaining/unallocated amount.
- Show clear validation messages.
- Save is disabled until payer total and allocation total both equal the expense amount.

**Behavior**
- Recalculate when amount, payer, participant or split method changes.
- Warn before navigating away with unsaved changes.
- Save expense, payer rows and split rows in one database transaction.

### SCR-011 — Expense details

**Elements**
- Description, amount, date and category.
- Who paid and each contribution.
- Who participated and each allocation.
- Split method.
- Notes.
- Balance impact summary where useful.

**Actions**
- Edit.
- Delete (soft delete).
- Restore when viewing a deleted expense.

### SCR-012 — Edit expense

Same fields as Add Expense, prefilled from persisted data.

**Behavior**
- Save all changes atomically.
- Recalculate balances from source transactions.
- Do not create duplicate payer/split rows.
- If expense was deleted, require restore before editing or define an explicit edit-while-deleted workflow; keep behavior consistent.

### SCR-013 — Group balances

**Purpose:** Make each member's position understandable.

**Elements**
- Summary: total to receive and total to pay, without double-counting as group spending.
- Member rows showing name, net balance and status.
- Filters: All, You owe, Owed to you, Settled (where “you” means local manager/current member).

**Labels**
- Positive: “Gets back” / “Should receive”.
- Negative: “Owes”.
- Zero: “Settled”.

Always show a textual label alongside semantic color.

### SCR-014 — Settlement suggestions

**Purpose:** Show practical payments that would settle current balances.

**Elements**
- Suggested transfers grouped by debtor.
- From member, to member and amount.
- Remaining balance after suggested transfer, where useful.
- Explanation that suggestions are not payments.

**Actions**
- Record payment.
- Refresh/recalculate suggestions.

Never mark a suggestion as paid automatically.

### SCR-015 — Record settlement

**Fields**
- From member.
- To member.
- Amount.
- Date.
- Payment method: Cash, Bank, UPI, Other.
- Notes.

**Behavior**
- Sender and receiver must differ.
- Amount must be positive.
- Support partial payment.
- Show current outstanding balance for context.
- Confirmation before save.
- Save only a record of an actual payment; no payment gateway integration.

### SCR-016 — Settlement history

**Elements**
- Chronological settlement list.
- Sender, receiver, amount, date and method.
- Active/reversed status.

**Actions**
- View details.
- Reverse/cancel with reason/confirmation.
- Preserve reversal history.

### SCR-017 — Activity history

**Elements**
- Timeline grouped by date.
- Event icon and summary.
- Actor/local manager label where relevant.
- Link to affected group, expense or settlement.

Provide filters by group and event type when practical.

### SCR-018 — Group reports (P1)

**Elements**
- Total spending over time.
- Category breakdown.
- Member contribution vs share.
- Outstanding balances.
- Settlements over time.

**Rules**
- Reports are group-currency-specific.
- Charts must have accessible labels and a tabular/text alternative.
- Avoid implying that contribution equals consumption.

### SCR-019 — Backup / Restore

**Elements**
- Full application backup.
- Export individual group.
- Restore from file.
- Last backup information if tracked.
- Clear explanation of where the file will be saved/shared.

**Restore flow**
1. Select backup file.
2. Validate file and version.
3. Preview included groups and record counts.
4. Choose merge or replace where supported.
5. Confirm.
6. Restore transactionally.
7. Show success summary or actionable error.

Never silently overwrite data.

### SCR-020 — Settings

**Elements**
- Theme: System / Light / Dark.
- Default currency for newly created groups.
- Backup and restore entry.
- About, version and privacy explanation.
- Optional app lock may be deferred.

### SCR-021 — Category management (P1)

**Elements**
- Default and custom categories.
- Add/edit/archive custom category.
- Icon and optional color.

**Rules**
- Do not break historical expense references when a category is archived.
- Default categories should not be destructively removed.

## 5. Interaction and validation standards

- Inline validation should appear near the field that needs correction.
- Use confirmation dialogs for archive, delete, restore, replace and settlement reversal.
- Avoid success messages until the database operation succeeds.
- Preserve form state if a recoverable save error occurs.
- Use explicit loading, empty, error and offline states.
- Use keyboard-friendly input types for amounts and phone numbers.
- Do not use color alone to convey balance status.
- Keep currency formatting consistent and locale-aware.

## 6. Responsive behavior

- Phone-first layout.
- On phones, use a single-column form and vertically stacked cards.
- On tablets, use wider content constraints and optional two-column overview layouts.
- Avoid fixed-width layouts that overflow smaller Android screens.
- Ensure bottom navigation and floating action buttons do not obscure form controls.
- Respect Android system bars, safe areas and keyboard resizing.

## 7. Design handoff expectations

The coding agent should:
1. Build a consistent design system and reusable components before duplicating styles.
2. Implement both themes from semantic design tokens.
3. Use the screen inventory and flows as the baseline.
4. Keep financial calculations out of Vue components.
5. Use realistic sample data during UI development, but do not ship mock data as user data.
6. Include loading, empty, validation, error and confirmation states—not only ideal screenshots.
7. Ask for clarification before making a design decision that changes a financial rule.
