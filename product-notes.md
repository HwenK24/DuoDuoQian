# Personal Finance Tracker --- Product Notes V2

## 1. Product Overview

A personal finance tracker focused on understanding monthly spending,
remaining money, recurring transactions, bills, savings goals, and
visual financial analytics.

### Core principles

-   **Transactions = what actually happened**
-   **Recurring transactions = rules/templates for expected repeating
    income or expenses**
-   **Monthly Remaining = Expected income − Expected/Recorded expenses**
-   **Savings = money allocated to specific savings goals**
-   Savings and normal expenses remain separate.

------------------------------------------------------------------------

## 2. Navigation

Proposed bottom navigation:

``` text
🏠 Dashboard
💳 Transactions
📋 Bills
🎯 Savings
```

Settings sits outside the bottom navigation and can contain recurring
transactions, categories, notifications, and export.

------------------------------------------------------------------------

## 3. Dashboard

### 3.1 Default view

-   Defaults to the current month.
-   Users can switch between months.
-   The selected month affects monthly income, expenses, remaining
    amount, spending analytics, and bills.

### 3.2 Main financial overview

The Dashboard should prioritize **Remaining**.

``` text
┌─────────────────────────────────────┐
│          💵 REMAINING               │
│                                     │
│             RM1,800                 │
│          this month                 │
│                                     │
│  Expected income RM3,500            │
│  Expenses        RM1,700            │
└─────────────────────────────────────┘
```

Calculation:

``` text
Monthly Remaining = Expected Income − Expected/Recorded Expenses
```

Expected Income combines recurring income expected for the selected
month with manual/non-recurring income already recorded in that month.
For each recurring income rule, use the generated transaction amount
when it exists; otherwise use the rule amount while that occurrence is
still expected. Never add both amounts. Expected/Recorded Expenses use
the same replacement rule for recurring expenses. This keeps Remaining
forward-looking without double counting generated transactions.

Supporting cards can show:

``` text
┌───────────────────┐ ┌───────────────────┐
│ 💰 Income         │ │ 🛒 Expenses       │
│ RM3,500           │ │ RM1,700           │
└───────────────────┘ └───────────────────┘
```

### 3.3 Add Transaction

The **+ Add Transaction** action should be easy to access from both:

-   Dashboard
-   Transactions screen

Recommended interaction:

``` text
＋ Add Transaction

→ Expense
→ Income
```

### 3.4 Dashboard visual sections

Below the financial overview, show:

1.  Spending trend / analytics
2.  Bills requiring attention
3.  Savings goals

Bills and savings should show summaries rather than every record, with
**View all** actions.

------------------------------------------------------------------------

## 4. Monthly Remaining Analytics

Monthly Remaining may also be shown as a historical chart so the user
can compare how much money remained in each month.

For each month:

``` text
Monthly Remaining
=
Expected Income
−
Total Expenses
```

Example:

  Month     Expected Income   Expenses   Monthly Remaining
  ------- ----------------- ---------- -------------------
  May               RM3,500    RM3,000               RM500
  Jun               RM3,500    RM2,800               RM700
  Jul               RM3,500    RM3,000               RM500
  Aug               RM3,500    RM1,700             RM1,800

The analytics chart shows each month's independent Monthly Remaining
value only. Values are not carried forward or accumulated across months.

------------------------------------------------------------------------

## 5. Transactions

### 5.1 Transaction types

The Transactions section stores both:

-   Income
-   Expense

Income appears alongside expenses in the same transaction history.

### 5.2 Add transaction fields

  Field         Input
  ------------- ------------------
  Date          Date picker
  Type          Income / Expense
  Category      Dropdown
  Amount        Number
  Description   Optional text

### 5.3 Manage transactions

Users can:

-   Add transactions
-   Edit existing transactions
-   Delete transactions

Editing a transaction modifies only that specific record.

For example, an automatically created salary transaction of RM3,500 can
be edited to RM3,650 for that month without changing its recurring
template.

### 5.4 Transaction date filtering

The Transactions screen defaults to the current calendar month. Its
income and expense totals and transaction history use the selected date
range.

The Transactions screen uses a compact period control that displays the
active month. Opening it shows a twelve-month picker with year
navigation. A separate date-range icon opens the inclusive custom start
and end date fields without permanently taking up page space. Either
option can be combined with search/type/category filters and reset to
the current month.

------------------------------------------------------------------------

## 5. Recurring Transactions

### 5.1 Purpose

Instead of separate systems for "main income" and "fixed expenses", use
one general **Recurring Transactions** feature.

Any transaction type can be automated.

Examples:

  Recurring transaction   Type         Amount Frequency
  ----------------------- --------- --------- -----------
  Salary                  Income      RM3,500 Monthly
  Rent                    Expense       RM800 Monthly
  Insurance               Expense       RM150 Monthly
  Freelance retainer      Income        RM500 Monthly

This allows both recurring income and recurring expenses to use the same
system.

### 5.2 Management

Suggested location:

**Settings → Recurring Transactions**

``` text
Recurring Transactions

💰 Salary
Income · RM3,500
Monthly · 25th
● Active

🏠 Rent
Expense · RM800
Monthly · 1st
● Active

🛡 Insurance
Expense · RM150
Monthly · 5th
● Active

                    ＋ Add
```

Suggested fields:

  Field          Input
  -------------- --------------------------
  Type           Income / Expense
  Category       Dropdown
  Amount         Number
  Description    Text
  Frequency      Monthly / future options
  Day of month   Number
  Active         Toggle

### 5.3 Generated transactions

A recurring transaction creates a **normal transaction record**.

``` text
Recurring transaction
Salary · RM3,500 · Monthly · 25th
        ↓
25 Aug 2026
        ↓
Transaction
Salary +RM3,500
```

Generated records can then be independently edited or deleted.

### 5.4 Editing generated transactions

If August salary is generated as RM3,500 but the actual record should be
RM3,650:

-   Edit the August transaction to RM3,650.
-   Keep the recurring template at RM3,500.
-   September continues to use the template amount of RM3,500 unless the
    template itself is edited.

### 5.5 Deleting generated transactions

Deleting a generated transaction should only remove that occurrence. It
should **not** deactivate the recurring template.

Example confirmation:

``` text
Delete this transaction?

This will only delete the
August 2026 transaction.

Your recurring transaction
"Salary" will remain active.

[Cancel] [Delete]
```

To stop future transactions, deactivate the recurring transaction
template.

### 5.6 Active / inactive

Recurring transaction templates should have an Active toggle.

**Active:** future scheduled occurrences continue.

**Inactive:** future occurrences stop, while historical generated
transactions remain unchanged.

### 5.7 Deleting recurring rules

A recurring rule may be permanently deleted only when it has never
generated a transaction. Deletion requires confirmation.

If generated transaction history exists, the rule must be deactivated
instead. This stops future occurrences while preserving the link and
history of generated transactions.

### 5.8 Duplicate prevention

The backend must prevent the same recurring rule from generating
duplicate transactions for the same scheduled period.

For example, opening the app multiple times should not generate multiple
August salary transactions.

------------------------------------------------------------------------

## 7. Expected Income and Dashboard Logic

The main income often arrives near the end of the month, but the
Dashboard should not wait for the physical income transaction before
using it in the Remaining calculation.

For the Dashboard, **Expected Income** combines:

-   recurring income expected for the selected month; and
-   manual/non-recurring income already recorded in that month.

Each recurring rule contributes exactly one amount. Before its monthly
transaction is generated, use the rule amount. After generation, use
the generated transaction's current amount, including any occurrence-
only edit. Never add both the rule amount and generated amount.

Expected/Recorded Expenses use the same rule-replacement behavior for
recurring expenses, plus manual expense transactions already recorded.

Example on August 10:

``` text
Expected income       RM3,500
Expenses              RM700
─────────────────────────────
Remaining             RM2,800
```

Even if the salary transaction itself is scheduled for August 25, the
Dashboard can use RM3,500 as the expected monthly income.

Transactions remain the record of actual/generated occurrences, while
the Dashboard stays forward-looking without double counting.

------------------------------------------------------------------------

## 8. Bills

Bills are **payment reminders / payment records**, not automatic
expenses.

A bill does not automatically create an expense transaction.

This intentionally keeps Bills separate from Recurring Transactions.

### 7.1 Bill template management

The main Bills screen answers:

> What bills do I need to deal with this month?

Bill template management answers:

> What recurring bills do I have configured?

Suggested location:

**Bills → Manage Templates**

``` text
Bill Templates

Internet
Monthly · Due 15th
● Active

Maybank Credit Card
Monthly · Due 28th
● Active

Netflix
Monthly · Due 20th
○ Inactive

                    ＋ Add
```

### 7.2 Bill template fields

  Field       Input
  ----------- --------------------------------
  Bill name   Text
  Due date    Day of month / specific date
  Recurring   Monthly toggle
  Reminder    Number of days before due date
  Active      Toggle

### 7.3 Active / inactive

**Active:**

-   Appears in the main billing flow.
-   Future recurring bill records continue to be generated.

**Inactive:**

-   Does not appear in the main billings.
-   Does not generate future recurring bills.
-   Historical bill records remain.
-   Can be reactivated later.

Inactive is different from deleted.

A bill template may be permanently deleted only when it has never
generated a bill record. Deletion requires confirmation. Templates with
generated bill history must be deactivated instead.

### 7.4 Marking a bill as paid

The main Bills screen should provide a clear action:

``` text
Internet
Due 15 Aug

[✓ Mark as Paid]
```

On confirmation, record the paid date/time and change the bill to Paid.

``` text
Internet
✓ Paid · 15 Aug
```

### 8.5 Bill statuses

Bills should be visually grouped to make pending items easy to identify.

``` text
Overdue

❌ Credit Card

Due this week

⚠️ Internet
⚠️ Water

Paid

✅ Insurance
```

An unpaid bill past its due date can be treated as overdue
automatically.

### 8.6 Recurring bills

Recurring bills should be generated only for the **current month**, not
many future months in advance.

``` text
Bill template
Maybank Credit Card
Due day: 28
        ↓
August bill generated
        ↓
User marks it as paid
        ↓
September arrives
        ↓
September bill generated
```

------------------------------------------------------------------------

## 9. Savings

Keep the feature name **Savings** for V1.

Savings goals are completely separate from normal expense categories and
transactions.

Examples:

-   Japan Trip
-   Emergency Fund
-   New Laptop

### 8.1 Create savings goal

  Field                    Input
  ------------------------ ----------
  Goal name                Text
  Target amount            Number
  Scheduled contribution   Number
  Contribution frequency   Monthly
  Target date              Optional

### 8.2 Savings activity log

Savings should have its own activity history.

Types:

-   Contribution
-   Spending

Contribution and Spending use separate add actions in Goal Detail.
Add Spending records an amount, date, and optional description for the
specific goal.

Example:

``` text
Japan Trip

19 Aug   + RM500   Contribution
01 Aug   - RM100   Spending — Flight deposit
01 Jul   + RM500   Contribution
01 Jun   + RM500   Contribution
```

Current savings should be calculated from these transactions rather than
stored as a manually maintained balance.

Conceptually:

``` text
Current Savings
=
Contributions
− Spending
```

### 8.3 Saved %

``` text
Current savings
÷
Target amount
× 100
```

Example:

``` text
Current savings = RM3,500
Target amount = RM5,000
Saved = 70%
```

### 9.4 Spent %

``` text
Total spending
÷
Target amount
× 100
```

Example:

``` text
Target amount = RM5,000
Spent = RM1,250
Spent = 25%
```

Saved % and Spent % remain independent.

``` text
Japan Trip

Target amount: RM5,000
Spent: RM1,250 (25%)

Current savings: RM3,500 (70%)
```

------------------------------------------------------------------------

## 10. Automated Savings Contributions

Savings goals should support scheduled automated contributions.

``` text
Japan Trip

Scheduled contribution
RM500

Frequency
Monthly

Automated
● Active
```

### 10.1 Active / inactive

**Active:** scheduled contributions continue to be automatically added
to the savings activity log.

**Inactive:**

-   No future automatic contribution is added.
-   The savings goal itself remains.
-   Existing savings transactions remain unchanged.
-   The schedule can be reactivated later.

### 10.2 Manual adjustment

Users must also be able to manually adjust savings amounts through
savings transactions.

For example, the normal scheduled contribution may be RM500, while the
user manually adds RM800 in a particular month.

This should not necessarily change the recurring scheduled amount.

### 10.3 No scheduled-contribution reminder

No reminder is required for scheduled savings contributions.

Instead, prioritize a clear activity log showing money moving into and
out of each savings goal.

------------------------------------------------------------------------

## 11. Total Savings

Dashboard **Total Savings** represents the current savings balance
across all active savings goals.

Example:

``` text
Japan Trip       RM4,500
Emergency Fund   RM2,000
Laptop             RM500
────────────────────────
Total Savings    RM7,000
```

This is goal savings tracked inside the app, not necessarily the user's
actual bank-account balance.

Savings contributions do not count as normal expenses.

------------------------------------------------------------------------

## 12. Categories

Preset examples:

### Fixed / recurring expense categories

-   Rent
-   Utilities
-   Internet
-   Insurance
-   Subscriptions

### Variable expense categories

-   Food
-   Groceries
-   Transportation
-   Shopping
-   Entertainment
-   Healthcare

### Income categories

-   Salary
-   Bonus
-   Freelance
-   Side income

Categories can be manually added.

Suggested fields:

  Column
  -----------------------
  id
  name
  type (expense/income)
  is_default
  is_active
  created_at

Deactivation is preferable to deleting categories that are referenced by
historical transactions.

------------------------------------------------------------------------

## 13. Analytics and Visual Direction

The app should be visually aided rather than spreadsheet-like. The
agreed direction is **clean, soft, cute-professional, and restrained**
rather than using many unrelated pastel colors.

Use mostly neutral/off-white surfaces, dark charcoal text, one primary
soft accent family (for example muted lavender), and muted status colors
only where meaning is required. Cute character should come from rounded
shapes, spacing, typography, subtle icons, and gentle accent tints
rather than many colors.

Use:

-   Charts
-   Icons
-   Progress bars
-   Status indicators
-   Financial summary cards

### 13.1 Monthly spending trend

Use a **vertical stacked bar chart**.

Requirements:

-   One bar per month
-   Expense categories stacked within each bar
-   Total bar height represents total monthly spending for the selected
    categories
-   Categories visually differentiated
-   Category filtering must support multi-select
-   Users can select multiple categories at the same time (for example
    Food + Shopping + Entertainment)
-   Each monthly bar should stack only the selected categories
-   Include an **All Categories** option to quickly select/reset the
    full category set

``` text
Amount
  │
  │       █
  │ █     █
  │ █ █   █
  │ █ █ █ █
  │ █ █ █ █
  └────────────
    Jan Feb Mar
```

Possible filters:

``` text
[✓ All Categories] [✓ Food] [✓ Shopping] [Transport] [✓ Entertainment]
```

The filter supports selecting more than one category at once. For
example, selecting Food + Shopping + Entertainment shows only those
category blocks within each monthly stacked bar.

### 13.2 Monthly Remaining chart

Show the independent Monthly Remaining value for each month as a
historical trend chart.

``` text
Monthly Remaining

RM2k │                ●
     │       ●
RM1k │  ●         ●
     │
   0 └────────────────────
       May Jun Jul Aug
```

Each point represents:

``` text
Expected Income for that month − Expected/Recorded Expenses for that month
```

The values are **not accumulated across months**.

### 13.3 Savings visuals

Savings goals should use progress bars or similar visual indicators.

``` text
Japan Trip                       70%
██████████████░░░░

Emergency Fund                   40%
████████░░░░░░░░
```

### 13.4 Bills visuals

Use clear status indicators for overdue, due soon, upcoming, and paid
bills.

------------------------------------------------------------------------

## 14. CSV Export

The app must support exporting the **Transactions table for a selected
date range**.

Example:

``` text
Export Transactions

From
[ 01 Aug 2026 ]

To
[ 31 Aug 2026 ]

[ Export CSV ]
```

The export should include relevant transaction information such as:

-   Date
-   Type
-   Category
-   Amount
-   Description
-   Relevant transaction metadata

Useful date presets can later include:

-   This month
-   Last month
-   Last 3 months
-   This year
-   All time
-   Custom range

Bills and savings do not need to be mixed into the Transactions CSV.
Separate exports can be considered later.

------------------------------------------------------------------------

## 15. Current Database Direction

Current core tables:

1.  `categories`
2.  `transactions`
3.  `recurring_transactions`
4.  `bill_templates`
5.  `bills`
6.  `savings_goals`
7.  `savings_transactions`
8.  `notification_settings`

### 15.1 categories

  Column
  -----------------------
  id
  name
  type (expense/income)
  is_default
  is_active
  created_at

### 15.2 transactions

Stores both income and expenses, including records generated from
recurring transaction templates.

  Column
  --------------------------
  id
  transaction_date
  transaction_type
  category_id
  amount
  description
  recurring_transaction_id
  created_at
  updated_at

`recurring_transaction_id` identifies whether the record originated from
a recurring transaction template.

### 15.3 recurring_transactions

Stores rules for automatically creating income or expense transactions.

  Column
  -----------------------
  id
  type (income/expense)
  category_id
  amount
  description
  frequency
  day_of_month
  is_active
  created_at
  updated_at

A uniqueness mechanism should prevent duplicate generated occurrences
for the same recurring rule and period.

### 15.4 bill_templates

  Column
  ---------------
  id
  name
  due_day
  amount
  is_recurring
  reminder_days
  is_active
  created_at
  updated_at

### 15.5 bills

  Column
  -------------------------------
  id
  bill_template_id
  due_date
  status (pending/paid/overdue)
  paid_at
  created_at

### 15.6 savings_goals

  Column
  ------------------
  id
  name
  target_amount
  planned_budget
  target_date
  scheduled_amount
  frequency
  automated_active
  is_active
  created_at
  updated_at

### 15.7 savings_transactions

  Column
  ------------------------------
  id
  savings_goal_id
  transaction_date
  type (contribution/spending)
  amount
  description
  created_at

Current savings is calculated from these transactions.

### 15.8 notification_settings

  Column
  ------------------------
  id
  daily_reminder_enabled
  daily_reminder_time
  bill_reminder_enabled
  created_at
  updated_at

There is no scheduled savings contribution reminder requirement.

The schema above is still product-level and will need technical
refinement before implementation, including user IDs, UUIDs, foreign
keys, constraints, indexes, timestamps, and Supabase Row-Level Security.

------------------------------------------------------------------------

## 15. Separation of Concepts

``` text
                    PERSONAL FINANCE TRACKER
                              │
          ┌───────────────────┼───────────────────┐
          │                   │                   │
    TRANSACTIONS            BILLS              SAVINGS
          │                   │                   │
          │             Bill Templates       Savings Goals
          │                   │                   │
          │                   ↓              Savings Schedule
          │                 Bills                │
          │                                      ↓
          │                             Savings Transactions
          │
    Recurring Transactions
          │
          ↓
    Auto-created Transactions
```

### Important rules

1.  Recurring transactions create normal transaction records.
2.  Recurring transactions can represent either income or expenses.
3.  Bills are separate payment reminders/records and do not
    automatically create expenses.
4.  Savings transactions are separate from normal transactions.
5.  Savings contributions are not expenses.
6.  Monthly Remaining is a monthly financial metric and Savings remains
    a separate concept.
7.  Editing a generated transaction does not change its recurring
    template.
8.  Deleting a generated transaction does not deactivate its recurring
    template.
9.  Deactivating a recurring transaction stops future generated
    transactions but preserves history.
10. Deactivating a bill template stops future bills and removes it from
    main billings while preserving history.
11. Deactivating automated savings stops future scheduled contributions
    but preserves the goal and activity history.
12. The Dashboard uses expected income rather than waiting for income to
    physically arrive.

------------------------------------------------------------------------

## 15. Supabase

Supabase remains the selected backend.

Intended use:

-   PostgreSQL database
-   Supabase Auth (supported; lower priority for initial prototype)
-   Row-Level Security
-   Database functions/triggers or scheduled logic where appropriate
-   Application data storage
-   CSV export support

For a personal app used by one person, the previously reviewed Supabase
free-tier limits are expected to be more than sufficient.

CSV export also provides a manual backup mechanism for transaction data.

------------------------------------------------------------------------

## 18. Agreed V1 Product Decisions

### Dashboard and analytics

-   [x] Dashboard defaults to the current month and supports switching
    months.
-   [x] Dashboard hero metric is Monthly Remaining.
-   [x] Monthly Remaining = Expected Income − Expected/Recorded Expenses.
-   [x] Dashboard uses expected monthly income even when salary normally
    arrives near month-end.
-   [x] No Accumulated Remaining field or separate accumulated chart is
    required.
-   [x] Analytics may show a Monthly Remaining trend, with each month
    calculated independently.
-   [x] Monthly Spending Trend uses a vertical stacked bar chart.
-   [x] Monthly Spending Trend supports multi-select category filtering
    plus an All Categories option.
-   [x] Hovering a stacked Spending Trend segment shows only that
    segment's category and amount rather than every category in the
    month.

### Transactions and categories

-   [x] Income and expenses live in the same Transactions section.
-   [x] Add Transaction is easily accessible from both Dashboard and
    Transactions.
-   [x] Existing transactions can be edited and deleted.
-   [x] Transactions are grouped by date and can be searched/filtered by
    type, category, and date range.
-   [x] Transactions default to the current calendar month and provide
    a compact month picker plus an inclusive custom date-range dialog
    with a current-month reset.
-   [x] Category filters support multi-select where useful.
-   [x] Categories can be Active or Inactive.
-   [x] Inactive categories remain attached to historical transactions
    but are hidden from new entry.
-   [x] A category can be permanently deleted only if it has never been
    used.
-   [x] Custom categories can have icons.

### Recurring transactions

-   [x] Any normal transaction type can be recurring, including income
    and expense.
-   [x] Recurring rules create normal transaction records.
-   [x] Generated transactions can be edited or deleted independently of
    their recurring rule.
-   [x] Recurring rules can be edited when a permanent amount changes;
    the new value applies to future occurrences only.
-   [x] Recurring rules can be Active/Inactive.
-   [x] A recurring rule can be permanently deleted only when it has no
    generated transaction history; otherwise it must be deactivated.
-   [x] Reactivating a recurring rule does not backfill the period when
    it was inactive.
-   [x] If a recurring rule is created mid-month and its scheduled date
    has already passed, it starts next month. If the date has not
    passed, it can run in the current month.
-   [x] Missed automatic generations should be caught up while retaining
    the intended scheduled transaction date.
-   [x] For schedules on the 29th--31st, use the last valid day of
    shorter months.
-   [x] Duplicate generation must be prevented.

### Bills

-   [x] Bills are reminders/payment-status records and remain separate
    from Transactions.
-   [x] Bills have no amount field.
-   [x] Recurring bill templates can be Active/Inactive.
-   [x] A bill template can be permanently deleted only when it has no
    generated bill history; otherwise it must be deactivated.
-   [x] Inactive templates stop future bills while preserving history.
-   [x] Bills can be marked Paid and record `paid_at`.
-   [x] Unpaid bills become Overdue after their due date.
-   [x] Recurring bills generate only as needed rather than creating
    many future records.
-   [x] One-off/non-recurring bills are supported.
-   [x] One-off bills remain overdue until paid or deleted.
-   [x] Bills screen supports Current and History views.
-   [x] For recurring bills due on the 29th--31st, use the last valid
    day of shorter months.

### Savings

-   [x] Keep the feature name Savings for V1.
-   [x] Savings goals are separate from normal expense
    categories/transactions.
-   [x] Savings activity types are Contribution and Spending only.
-   [x] Current Savings = Contributions − Spending. Negative balances
    are allowed.
-   [x] Saved % and Spent % remain independent.
-   [x] Savings goals support scheduled automated contributions.
-   [x] Automated contributions can be Active/Inactive.
-   [x] Reactivating automated contributions does not backfill inactive
    months.
-   [x] Users can manually add/edit savings activity.
-   [x] No scheduled-contribution reminder is needed.
-   [x] A savings goal can exceed 100% of its target.
-   [x] Reaching the target does not automatically stop scheduled
    contributions; the user manages the schedule manually.
-   [x] Total Savings on Dashboard represents current balances across
    active savings goals.
-   [x] Savings Goal Detail shows target/progress, Saved %, Spent %,
    scheduled contribution status, and chronological activity.

### Notifications, settings, account and data

-   [x] Optional daily transaction-logging reminder is supported.
-   [x] Bill reminders are supported based on the bill/template reminder
    setting.
-   [x] An overdue bill alert can be sent once when a bill becomes
    overdue.
-   [x] Savings contribution reminders are not required.
-   [x] Settings contains Categories, Recurring Transactions,
    Notifications, Export Data, Appearance, and Account.
-   [x] Authentication via Supabase Auth is supported but is a
    lower-priority V1 concern.
-   [x] User-owned data should be protected with Supabase Row-Level
    Security.
-   [x] Account timezone defaults from browser/device and is used for
    date-based automation.
-   [x] Destructive actions require confirmation; use Active/Inactive
    instead of deleting structures with history where appropriate.
-   [x] CSV export supports the Transactions table for a user-selected
    date range.

### Frontend and visual direction

-   [x] Build a responsive web app first rather than separate web and
    native-mobile apps.
-   [x] Make the responsive web app an installable PWA, optimized for
    iPhone Home Screen use.
-   [x] Design mobile-first so the same web/PWA codebase works well on
    desktop and iPhone.
-   [x] PWA push notifications should support the daily transaction
    reminder, bill reminders, and one overdue-bill alert when
    notification permission is enabled.
-   [x] Date-based automation and reminder scheduling should run
    server-side rather than relying on the PWA remaining open in the
    background.
-   [x] Native mobile/App Store distribution can be considered later if
    needed.
-   [x] Current frontend direction: React + TypeScript + Vite.
-   [x] Current UI direction: Tailwind CSS + shadcn/ui, with Recharts
    for charts and a simple icon library such as Lucide.
-   [x] Visual style is clean, soft, cute-professional, and restrained
    rather than highly colorful.
-   [x] Use mostly neutral backgrounds, one primary soft accent family,
    subtle rounded cards, clean icons, and muted status colors.
-   [x] Charts should be customized to fit the restrained design rather
    than using default corporate styling.
-   [x] No investment feature is included in V1.

------------------------------------------------------------------------

## 19. Implementation Status

Product discovery and V1 behavior are largely finalized, and
implementation is underway.

### Completed backend foundation

-   [x] Supabase project, Auth user, final V1 schema, ownership, RLS,
    and authenticated-user policies are configured.
-   [x] Default income/expense categories and notification settings are
    seeded.
-   [x] Recurring transactions, recurring bills, and automated savings
    scheduling are implemented.
-   [x] Last-valid-day-of-month, no-backfill on reactivation, duplicate
    prevention, and catch-up occurrence-date rules are implemented.
-   [x] Supabase Cron `finance-automation-hourly` runs using
    `0 * * * *`.
-   [x] Database health check completed successfully.

### Completed frontend foundation

-   [x] **DuoDuoQian** initialized with React + TypeScript + Vite.
-   [x] Tailwind CSS and shadcn/ui configured.
-   [x] Supabase JS, React Router, Recharts, and Lucide React installed.
-   [x] `.env.local` and `src/lib/supabase.ts` configured;
    frontend-to-Supabase connection verified.
-   [x] Supabase email/password login and auth-aware protected routing
    implemented.
-   [x] Responsive shell implemented with desktop sidebar and mobile
    bottom navigation.
-   [x] Dashboard, Transactions, Bills, Savings, and Settings routes
    exist.
-   [x] Initial Dashboard visual skeleton created.
-   [x] Dashboard connected to Supabase with month navigation, expected
    income/expense resolution, category spending trend, independent
    Monthly Remaining trend, and bill/savings summaries.

### Transactions implementation

-   [x] Transactions load from and persist to Supabase with category
    information.
-   [x] Add both expense and income transactions.
-   [x] Edit existing transaction records.
-   [x] Delete transactions with confirmation.
-   [x] Editing/deleting a generated transaction affects only that
    occurrence, not its recurring rule.
-   [x] Search by description, category, or amount.
-   [x] Filter by All / Expenses / Income.
-   [x] Multi-select category filtering implemented.
-   [x] The list and income/expense totals default to the current month
    and respond to a selected whole month or custom inclusive date
    range.
-   [x] Transactions are grouped by date and recurring-generated records
    show an indicator.
-   [x] Description is the primary row label when present; category is
    secondary.
-   [x] Transaction form supports type, amount, category, date, and
    optional description.
-   [x] Category selectors display category names rather than raw IDs.

### Bills implementation

-   [x] Current bills are grouped into Overdue, Due This Week, Upcoming,
    and Paid This Month.
-   [x] Bills can be marked paid with confirmation and record `paid_at`.
-   [x] Paid bill history is available.
-   [x] One-off bills can be added and deleted with confirmation.
-   [x] Recurring bill templates can be added, edited, activated, and
    deactivated.
-   [x] Unused bill templates can be permanently deleted with
    confirmation; templates with history are protected.
-   [x] Bills remain reminders and never create expense transactions.

### Recurring transactions implementation

-   [x] Recurring income and expense rules can be added and edited in
    Settings.
-   [x] Rules can be activated and deactivated while preserving history.
-   [x] Unused recurring rules can be permanently deleted with
    confirmation; rules with generated history are protected.
-   [x] Dashboard Expected Income and Expected/Recorded Expenses replace
    rule estimates with generated transaction amounts without double
    counting.

### Savings implementation

-   [x] Savings goals can be created, edited, activated, and deactivated.
-   [x] Goal balances are calculated from contributions minus spending;
    negative balances and progress over 100% are supported.
-   [x] Saved % and Spent % are displayed independently.
-   [x] Goal detail includes target/progress, schedule status, and a
    chronological activity log.
-   [x] Contributions and spending can be added, edited, and deleted.
-   [x] Automated monthly contribution schedules can be configured and
    toggled without altering manual activity.

### Settings implementation

-   [x] Categories can be added, edited, activated, and deactivated;
    permanent deletion is limited to categories without transaction or
    recurring-rule history.
-   [x] Recurring transactions are managed from Settings.
-   [x] Notification preferences, reminder time, and account timezone
    persist to Supabase.
-   [x] Transactions can be exported as CSV for a selected date range.
-   [x] Device-local accent appearance preferences are supported.
-   [x] Dashboard chart palettes follow the selected appearance accent.
-   [x] Authenticated account identity and sign-out controls are
    available.

### PWA and mobile implementation

-   [x] Web app manifest, branded app icon, standalone display metadata,
    and production service-worker registration are configured.
-   [x] The service worker caches the application shell and same-origin
    assets for basic offline startup.
-   [x] Settings provides a native Install App action where supported
    and Safari Add to Home Screen guidance on iPhone/iPad.
-   [x] Mobile layout and bottom navigation account for iPhone safe-area
    insets and standalone display mode.
-   [x] All five primary areas, including Settings, are reachable from
    the mobile bottom navigation.

### Quality and release readiness

-   [x] Full frontend ESLint and TypeScript checks pass.
-   [x] The production Vite build completes successfully.
-   [x] Page routes are lazy-loaded into separate production chunks to
    reduce the initial JavaScript download.
-   [x] Form controls, switches, icon-only actions, filters, navigation,
    and progress indicators have accessible names or state semantics.
-   [x] Dense Bills, Savings, and Settings action rows reflow for narrow
    phone screens.
-   [x] The production preview serves the app shell, deep routes,
    manifest, and service worker successfully.

### Web Push implementation

-   [x] Users can enable or disable Web Push independently on each
    supported device from Settings.
-   [x] iPhone/iPad subscription controls require the app to be added to
    the Home Screen before requesting permission.
-   [x] User-owned push subscriptions are protected by RLS.
-   [x] The server-side reminder function handles daily transaction
    reminders, bill reminders, and one overdue alert per bill using the
    account timezone.
-   [x] A delivery ledger prevents duplicate sends and expired push
    subscriptions are removed automatically.
-   [ ] Apply the Web Push migration, configure VAPID/cron secrets,
    deploy the Edge Function, and activate its five-minute Cron job in
    the production Supabase project.

### Current visual system

-   [x] **Outfit** is the primary font.
-   [x] Warm charcoal/plum replaces pure black for primary text.
-   [x] Dusty lavender is the default interaction/accent family, with
    device-local sage and rose alternatives.
-   [x] Muted sage represents income; muted apricot is reserved for
    warnings; dusty rose represents destructive/overdue states.
-   [x] Cards remain soft, rounded, restrained, and mostly neutral.
-   [x] Inputs use white/high-contrast surfaces with visible borders and
    theme-aware accent focus states.
-   [x] Popovers/dropdowns use opaque surfaces with readable text.
-   [x] Important financial totals use stronger/larger typography while
    individual transaction amounts remain compact.

### Next implementation work

1.  Deploy and activate the implemented Web Push backend configuration.
2.  Deploy the frontend to HTTPS and complete a signed-in end-to-end
    test on the target phone, including installation and notification
    permission/delivery.

### Current local development configuration

The frontend uses environment variables rather than hard-coded Supabase
configuration:

``` env
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
VITE_VAPID_PUBLIC_KEY=...
```

The frontend must never contain the Supabase `service_role` key,
database password, or other server secrets. `.env.local` should remain
outside Git.

These product notes remain the source of truth for V1 behavior and
should continue to be updated as implementation decisions change.
