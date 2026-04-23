# Cashflow Manager — Architecture

**Date:** 2026-04-21  
**Stack:** React (Vite) + Node.js (Express) + PostgreSQL (local)  
**Audience:** Developer (you)

---

## L1 — System Context

```mermaid
C4Context
  title System Context — Cashflow Manager

  Person(user, "User", "Single person managing personal finances")

  System_Boundary(cashflow, "Cashflow Manager") {
    System(app, "Cashflow Manager", "Local web app for projecting personal daily cashflow")
  }

  SystemDb(postgres, "PostgreSQL", "Local database storing transactions and settings")

  Rel(user, app, "Views projections, manages transactions")
  Rel(app, postgres, "Reads and writes", "SQL over localhost")
```

Nothing external. No auth, no cloud, no third-party integrations.

---

## L2 — Container Diagram

```mermaid
C4Container
  title Container Diagram — Cashflow Manager

  Person(user, "User", "Uses browser at localhost:5173")

  Container_Boundary(cashflow, "Cashflow Manager") {
    Container(spa, "React SPA", "React + Vite + Tailwind", "All UI — timeline, charts, transaction forms")
    Container(api, "REST API", "Node.js + Express", "Business logic, projection engine, CRUD")
    ContainerDb(db, "PostgreSQL", "PostgreSQL 16 (local)", "Transactions, installment plans, settings")
  }

  Rel(user, spa, "Uses", "HTTP localhost:5173")
  Rel(spa, api, "API calls", "JSON/HTTP localhost:3001")
  Rel(api, db, "Reads and writes", "SQL via pg / Drizzle ORM")
```

### Port assignments
| Container | Port |
|---|---|
| React SPA (dev) | 5173 |
| Express API | 3001 |
| PostgreSQL | 5432 |

---

## L3 — API Component Diagram

```mermaid
C4Component
  title Component Diagram — Express API

  Container(spa, "React SPA", "React", "Frontend")
  ContainerDb(db, "PostgreSQL", "pg", "Database")

  Container_Boundary(api, "Express API") {
    Component(router, "Router", "Express Router", "Mounts all route handlers under /api")
    Component(txnRouter, "Transactions Router", "Express", "CRUD for recurring transactions")
    Component(installRouter, "Installments Router", "Express", "CRUD for installment plans")
    Component(projRouter, "Projection Router", "Express", "GET /projection?from&to returns daily balances")
    Component(settingsRouter, "Settings Router", "Express", "Starting balance, cushion threshold")
    Component(projEngine, "Projection Engine", "TypeScript", "Expands recurrence rules into daily balance map")
    Component(recurrence, "Recurrence Expander", "TypeScript", "Generates dates for bi-weekly/monthly/quarterly etc.")
  }

  Rel(spa, router, "HTTP requests", "JSON")
  Rel(router, txnRouter, "Routes /transactions")
  Rel(router, installRouter, "Routes /installments")
  Rel(router, projRouter, "Routes /projection")
  Rel(router, settingsRouter, "Routes /settings")
  Rel(projRouter, projEngine, "Calls with date range")
  Rel(projEngine, recurrence, "Uses to expand transactions")
  Rel(projEngine, db, "Reads transactions + settings", "SQL")
  Rel(txnRouter, db, "CRUD", "SQL")
  Rel(installRouter, db, "CRUD", "SQL")
  Rel(settingsRouter, db, "Read/write", "SQL")
```

---

## L4 — Dynamic: Projection Request Flow

```mermaid
C4Dynamic
  title Dynamic — How /projection is computed

  Container(spa, "React SPA", "React", "Frontend")
  ContainerDb(db, "PostgreSQL", "pg", "Database")

  Container_Boundary(api, "Express API") {
    Component(projRouter, "Projection Router", "Express", "Entry point")
    Component(projEngine, "Projection Engine", "TypeScript", "Core logic")
    Component(recurrence, "Recurrence Expander", "TypeScript", "Date generator")
  }

  Rel(spa, projRouter, "1. GET /api/projection?from=2026-04-21&to=2026-10-21", "HTTP")
  Rel(projRouter, projEngine, "2. project(from, to)")
  Rel(projEngine, db, "3. SELECT transactions, installment_plans, settings")
  Rel(projEngine, recurrence, "4. expandDates(txn, from, to) for each transaction")
  Rel(projEngine, projRouter, "5. Returns DailyBalance[]")
  Rel(projRouter, spa, "6. JSON array of {date, balance, transactions[]}", "HTTP 200")
```

---

## Database Schema

```sql
-- Single key-value store for app settings
CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Seed: starting balance and cushion threshold
INSERT INTO settings VALUES ('starting_balance', '0');
INSERT INTO settings VALUES ('cushion_threshold', '500');

-- All recurring income and expense streams
CREATE TABLE transactions (
  id          SERIAL PRIMARY KEY,
  label       TEXT NOT NULL,
  type        TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  amount      NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  frequency   TEXT NOT NULL CHECK (frequency IN (
                'once', 'biweekly', 'monthly',
                'quarterly', 'semiannually', 'annually'
              )),
  start_date  DATE NOT NULL,
  end_date    DATE,                        -- NULL = indefinite
  note        TEXT,                        -- optional user note
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Installment plans: big amount split into N equal payments
CREATE TABLE installment_plans (
  id               SERIAL PRIMARY KEY,
  label            TEXT NOT NULL,
  total_amount     NUMERIC(12, 2) NOT NULL CHECK (total_amount > 0),
  num_installments INT NOT NULL CHECK (num_installments > 1),
  interval         TEXT NOT NULL CHECK (interval IN ('weekly', 'biweekly', 'monthly')),
  start_date       DATE NOT NULL,
  note             TEXT,
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

-- Index to speed up date-range queries
CREATE INDEX idx_transactions_start_date ON transactions (start_date);
CREATE INDEX idx_installment_plans_start_date ON installment_plans (start_date);
```

### Key design decisions

- **No separate "occurrences" table.** Dates are computed at query time by the projection engine. This means no data to keep in sync when a transaction is edited. The trade-off: projection queries are always computed on the fly (fast enough for 12-month range over ~50 transactions).
- **Installment plans are not stored as expanded transactions.** Same reason — compute, not store. Editing a plan regenerates its schedule automatically.
- **`settings` is a flat key-value table.** Simple. Add new settings by inserting a row, not by altering the schema.

---

## REST API Design

Base URL: `http://localhost:3001/api`

### Transactions

| Method | Path | Description |
|---|---|---|
| `GET` | `/transactions` | List all |
| `POST` | `/transactions` | Create |
| `PUT` | `/transactions/:id` | Update |
| `DELETE` | `/transactions/:id` | Delete |

**Transaction object:**
```json
{
  "id": 1,
  "label": "Salary",
  "type": "income",
  "amount": "4500.00",
  "frequency": "biweekly",
  "start_date": "2026-04-25",
  "end_date": null,
  "note": null
}
```

### Installment Plans

| Method | Path | Description |
|---|---|---|
| `GET` | `/installments` | List all |
| `POST` | `/installments` | Create |
| `PUT` | `/installments/:id` | Update |
| `DELETE` | `/installments/:id` | Delete |

**Installment plan object:**
```json
{
  "id": 1,
  "label": "Tax bill",
  "total_amount": "3600.00",
  "num_installments": 12,
  "interval": "monthly",
  "start_date": "2026-05-01",
  "note": "Breaking 2026 tax liability into monthly chunks"
}
```

### Projection

| Method | Path | Description |
|---|---|---|
| `GET` | `/projection` | Get daily cashflow for a date range |

**Query params:** `from` (date, default today), `to` (date, default today + 365d)

**Response:**
```json
{
  "starting_balance": 2450.00,
  "cushion_threshold": 500,
  "days": [
    {
      "date": "2026-04-21",
      "opening_balance": 2450.00,
      "closing_balance": 2450.00,
      "inflow": 0,
      "outflow": 0,
      "transactions": []
    },
    {
      "date": "2026-04-25",
      "opening_balance": 2450.00,
      "closing_balance": 6950.00,
      "inflow": 4500.00,
      "outflow": 0,
      "transactions": [
        { "label": "Salary", "type": "income", "amount": 4500.00, "source": "transaction", "source_id": 1 }
      ]
    }
  ]
}
```

Only days with transactions are returned (sparse). The frontend fills in the "flat" days between. This keeps response payloads small.

### Settings

| Method | Path | Description |
|---|---|---|
| `GET` | `/settings` | Get all settings as key-value map |
| `PUT` | `/settings/:key` | Update a single setting |

---

## Projection Engine Logic

The engine runs entirely in memory after a single DB read:

```
function project(from: Date, to: Date): DailyBalance[] {
  1. Load settings (starting_balance, cushion_threshold)
  2. Load all transactions
  3. Load all installment_plans
  4. For each transaction: expandDates(txn, from, to)
     → returns array of { date, amount, type, label }
  5. For each installment_plan: expandInstallments(plan, from, to)
     → divides total_amount / num_installments, generates N dates
  6. Merge all events, sort by date
  7. Walk forward: carry running balance, build DailyBalance array
  8. Return sparse array (only days with events)
}
```

**Recurrence rules:**

| Frequency | Rule |
|---|---|
| `once` | Emit start_date only |
| `biweekly` | start_date + 14n days while ≤ end_date (or to) |
| `monthly` | start_date + n months (same day, clamp to month-end) |
| `quarterly` | start_date + 3n months |
| `semiannually` | start_date + 6n months |
| `annually` | start_date + 12n months |

Use `date-fns` (`addMonths`, `addWeeks`, `addYears`) — these handle month-end edge cases correctly.

---

## Project Structure

```
cashflow/
├── docs/
│   ├── PRD.md
│   └── architecture/
│       └── ARCHITECTURE.md
│
├── server/                        # Node.js + Express API
│   ├── src/
│   │   ├── index.ts               # App entry, Express setup
│   │   ├── db.ts                  # pg Pool + Drizzle setup
│   │   ├── schema.ts              # Drizzle schema (mirrors SQL above)
│   │   ├── routes/
│   │   │   ├── transactions.ts
│   │   │   ├── installments.ts
│   │   │   ├── projection.ts
│   │   │   └── settings.ts
│   │   └── lib/
│   │       ├── projection-engine.ts   # Core projection logic
│   │       └── recurrence.ts          # Date expansion per frequency
│   ├── migrations/
│   │   └── 001_initial.sql
│   ├── package.json
│   └── tsconfig.json
│
├── client/                        # React + Vite SPA
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx                # Router setup
│   │   ├── api/
│   │   │   └── client.ts          # Typed fetch wrappers for all endpoints
│   │   ├── pages/
│   │   │   ├── MonthlyOverview.tsx    # Primary: area chart, monthly nav
│   │   │   ├── Timeline.tsx           # Day-by-day scrollable list
│   │   │   ├── Transactions.tsx       # Table + add/edit modal
│   │   │   ├── Installments.tsx       # Installment plan manager
│   │   │   └── Settings.tsx           # Balance + cushion threshold
│   │   ├── components/
│   │   │   ├── CashflowChart.tsx      # Recharts area chart
│   │   │   ├── DayRow.tsx             # Single day in timeline
│   │   │   ├── TransactionModal.tsx   # Add/edit form modal
│   │   │   └── InstallmentModal.tsx   # Add/edit installment modal
│   │   ├── hooks/
│   │   │   └── useProjection.ts       # Fetches + caches projection data
│   │   └── lib/
│   │       └── formatters.ts          # Friendly date/currency formatters
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig.json
│
├── package.json                   # Root workspace (npm workspaces)
└── docker-compose.yml             # Optional: spin up Postgres in Docker
```

---

## Dependency Choices

| Need | Package | Why |
|---|---|---|
| API framework | `express` | Simple, no overhead for personal tool |
| DB ORM | `drizzle-orm` + `drizzle-kit` | Type-safe, lightweight, excellent migrations |
| DB driver | `pg` | Standard node-postgres |
| Date math | `date-fns` | Tree-shakeable, handles month-end edge cases correctly |
| Charts | `recharts` | React-native, composable, good area chart support |
| UI | `shadcn/ui` + Tailwind CSS | Copy-paste components, no install overhead |
| State | React Query (`@tanstack/react-query`) | Caching + invalidation for projection data |
| Routing | `react-router-dom` v6 | Standard |
| Validation | `zod` | Schema validation shared between client and server |

---

## Local Setup (Dev)

```bash
# 1. Postgres (via Docker or local install)
docker-compose up -d           # or: brew services start postgresql

# 2. Run migrations
cd server && npm run db:migrate

# 3. Start API
cd server && npm run dev       # ts-node-dev, hot reload on :3001

# 4. Start client
cd client && npm run dev       # Vite on :5173
```

`vite.config.ts` proxies `/api` → `localhost:3001` so no CORS handling needed in dev.

---

## Extension Points (not v1, but designed for)

- **Multiple accounts:** Add `account_id FK` to `transactions` and `settings`. The projection engine already receives a date range — just add an account filter.
- **Actuals reconciliation:** Add a `ledger` table for real transactions. Projection engine uses actuals up to today, projections after.
- **Notifications:** Add a cron job that runs the projection engine and sends a local OS notification if a sub-cushion day is within 7 days.
- **CSV import:** Parse bank export → match to existing transaction labels → seed ledger for reconciliation.
