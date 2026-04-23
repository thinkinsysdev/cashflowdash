# PRD: Personal Cashflow Manager

**Status:** Draft  
**Date:** 2026-04-21  
**Stack:** React + Local PostgreSQL  

---

## Problem & Why Now

Most personal finance apps focus on budgeting — categorizing past spending — but tell you nothing about whether you'll have money in your account *next Thursday*. Bank balances are a lagging indicator. The real anxiety is forward-looking: will rent clear before paycheck lands? Is there a month where three quarterly bills stack up? Can I afford that purchase in two weeks?

Spreadsheets are the common workaround, but they break down on recurring logic, don't visualize well, and require manual maintenance. The gap: **no simple tool shows you the daily ebb and flow of your money over the next 6–12 months** in a way that builds confidence rather than dread.

**Why now:** AI-era personal finance tools are getting more complex (bank integrations, ML categorization), not simpler. There's a real opening for a local-first, no-sync, zero-trust tool that treats your data as yours and focuses on a single job: *know what's coming*.

---

## Target User

Solo individual (likely the builder) managing personal finances — knows roughly what they earn and spend, but wants clarity and confidence without handing data to a third party. Values control, privacy, and simplicity over feature breadth.

---

## Success Criteria

- Can see any future date's projected balance in under 5 seconds from opening the app
- Data entry for a new recurring item takes under 30 seconds
- Monthly view immediately shows at-risk periods (projected negative balance or low cushion)
- Zero external services required — runs entirely on localhost

---

## What We're Building

A local-first cashflow forecasting app with a clean React UI backed by a local PostgreSQL database. Users define income and expense streams once; the app projects their balance forward day-by-day and surfaces the shape of their money over time.

---

## Core Features

### 1. Daily Cashflow Timeline

The primary view. A scrollable timeline showing projected daily balance for the next 12 months. Each day shows:
- Opening balance
- All transactions hitting that day (income or expense, with label)
- Closing balance

Days that dip below a configurable cushion threshold are visually flagged (amber/red). Days with a surplus above a threshold are highlighted (green). The goal: see at a glance where the rough patches are.

### 2. Monthly Overview (Primary Visualization)

A month-at-a-glance view showing the "ebb and flow" shape:
- A curve/area chart of daily balance across the month
- Total inflows vs. outflows for the month
- Lowest projected balance (the "danger point")
- End-of-month projected balance vs. prior month (trend)

Users can flip between months. The visualization should feel like a heartbeat — showing the rhythm of money moving through the month.

### 3. Recurring Transactions

Users define streams of income or expense with:

| Field | Options |
|---|---|
| Label | Free text (e.g., "Rent", "Salary", "Spotify") |
| Type | Income / Expense |
| Amount | Dollar amount |
| Start date | Date picker (friendly format: "Mon, Apr 21") |
| End date | Optional — leave blank for indefinite |
| Frequency | One-time, Bi-weekly, Monthly, Quarterly, Semi-annually, Annually |
| Day anchor | e.g., "15th of the month", "every other Friday" |

Frequency logic:
- **Bi-weekly:** every 14 days from start date
- **Monthly:** same date each month (with end-of-month handling)
- **Quarterly:** every 3 months from start date
- **Semi-annually:** every 6 months from start date
- **Annually:** same date each year

### 4. Split Payments (Installment Mode)

For a known total expense (e.g., annual insurance, tax bill, large purchase), users can break it into X equal installments at a chosen interval:

- Total amount
- Number of installments
- Interval (weekly, bi-weekly, monthly)
- Start date

The app generates the installment schedule and displays it as individual transactions in the timeline. Useful for mentally "pre-paying" irregular bills.

### 5. Data Entry UX

Fast entry is a first-class requirement. The add/edit form should:
- Use a modal or slide-in panel — no page navigation
- Default sensible values (type = Expense, frequency = Monthly, start = today)
- Use a human-readable date picker ("Mon, Apr 21, 2026" not "04/21/2026")
- Allow amount input without formatting (type `1200`, display as `$1,200.00`)
- Show a preview of upcoming dates before saving ("Next 5 occurrences: Apr 21, May 21...")
- Support keyboard-first workflow (Tab through fields, Enter to save)

### 6. Starting Balance

Users set their current account balance. The app uses this as the baseline and projects forward from today. Balance can be updated at any time (e.g., after reconciling actuals).

---

## Out of Scope (v1)

- Bank integration / Plaid / automatic import
- Actual transaction tracking / reconciliation
- Multiple accounts
- Budget categories / spending analysis
- Mobile app
- User authentication (single-user, localhost only)
- Currency conversion
- Notifications or alerts (future)

---

## Data Model (Postgres)

```sql
-- Current baseline balance
settings (
  key TEXT PRIMARY KEY,
  value TEXT
)

-- Income and expense streams
transactions (
  id          SERIAL PRIMARY KEY,
  label       TEXT NOT NULL,
  type        TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  amount      NUMERIC(12,2) NOT NULL,
  frequency   TEXT NOT NULL CHECK (frequency IN ('once','biweekly','monthly','quarterly','semiannually','annually')),
  start_date  DATE NOT NULL,
  end_date    DATE,
  day_anchor  TEXT,           -- e.g. '15' for monthly on 15th
  created_at  TIMESTAMPTZ DEFAULT NOW()
)

-- Installment plans (generates child transactions)
installment_plans (
  id              SERIAL PRIMARY KEY,
  label           TEXT NOT NULL,
  total_amount    NUMERIC(12,2) NOT NULL,
  num_installments INT NOT NULL,
  interval        TEXT NOT NULL CHECK (interval IN ('weekly','biweekly','monthly')),
  start_date      DATE NOT NULL,
  created_at      TIMESTAMPTZ DEFAULT NOW()
)
```

Cashflow projection is computed server-side by expanding each transaction's recurrence rule over a date range (today → today + 365 days) and aggregating by day.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend | React (Vite) |
| Charting | Recharts or Victory |
| UI Components | shadcn/ui + Tailwind |
| Backend | Node.js + Express (or Fastify) |
| Database | PostgreSQL (local) |
| ORM | Drizzle or Prisma |
| Date handling | date-fns |

---

## Page/Screen Map

```
/                   → Monthly overview (default view)
/timeline           → Day-by-day scrollable list
/transactions       → Manage all recurring items (table + add/edit modal)
/installments       → Manage installment plans
/settings           → Starting balance, cushion threshold
```

---

## Key UX Principles

1. **Confidence over precision.** The app is a projection tool, not an accounting ledger. Round numbers, clear labels, no false precision.
2. **Show the danger early.** Red months should be obvious before they arrive — not a surprise.
3. **Entry is instant.** Adding a new salary or bill should take one form fill, not a flow.
4. **Friendly dates everywhere.** Never show ISO dates to the user. Always "Mon, Apr 21" or "April 2026".
5. **Local and private.** No accounts, no cloud. Runs on `localhost:3000`.

---

## Open Questions

- Should bi-weekly transactions be anchored to a specific weekday (e.g., every other Friday) or just every 14 days from start?
- What's the right default "cushion" threshold for flagging low-balance days? (Suggest: configurable, default $500)
- Should the monthly chart show daily balance as a line/area, or bar chart per day?
- Do installment plans need their own label per installment, or inherit the plan label?

---

## Milestones

| # | Milestone | Description |
|---|---|---|
| 1 | Data foundation | Postgres schema, migrations, seed data, projection engine (expand recurrences over date range) |
| 2 | Core API | REST endpoints for transactions, installments, projection by date range |
| 3 | Timeline view | Scrollable day-by-day list with balance, color-coded days |
| 4 | Monthly overview | Area chart of daily balance per month, month navigation |
| 5 | Transaction management | Add/edit/delete modal with frequency options and occurrence preview |
| 6 | Installment plans | Split-payment form, generated schedule preview |
| 7 | Polish | Keyboard shortcuts, friendly dates, starting balance, cushion settings |
