# New Warriors Gym & Fitness Zone — Gym Management System

A complete, production-oriented gym management system for **New Warriors Gym & Fitness Zone**
(unisex · Devathanappatti, Tamil Nadu, India · ₹ INR · Asia/Kolkata).

The interface is a React + Vite + TypeScript + Tailwind single-page app. Every read and write goes
through one Google Apps Script Web App. The **only database is a Google Sheets workbook** — there is
no Supabase, Firebase, MongoDB, MySQL or PostgreSQL anywhere in the stack.

---

## Contents

- [What is included](#what-is-included)
- [Architecture](#architecture)
- [Quick start (local)](#quick-start-local)
- [Development credentials](#development-credentials)
- [Available scripts](#available-scripts)
- [Project structure](#project-structure)
- [API model](#api-model)
- [Business rules that are enforced by the backend](#business-rules-that-are-enforced-by-the-backend)
- [Documentation](#documentation)
- [Security highlights](#security-highlights)
- [Deployment in one paragraph](#deployment-in-one-paragraph)
- [Known constraints](#known-constraints)

---

## What is included

| Area | Features |
| --- | --- |
| **Members** | Register, search, filter, paginate, edit, soft-delete and restore members; profile with membership, invoice and payment history; WhatsApp consent tracking |
| **Plans** | Admin-configured Monthly / Quarterly / Half-Yearly / Yearly / Custom plans. Prices are never assumed — they start at ₹0 and must be set by a Super Admin |
| **Memberships** | Create, renew, extend and cancel. Renewal keeps the old row untouched and creates a linked new membership + invoice + payments |
| **Billing** | Unique invoice numbers, discounts, tax, partial payments, balances, receipts, printable/PDF invoices, overpayment protection |
| **Payments** | Cash / UPI / Card / Bank Transfer / Other, transaction references, per-invoice allocation, daily reconciliation |
| **Expenses** | Categories, payment method, soft delete, monthly and category summaries |
| **Reports** | Financial, members, memberships, expenses, outstanding and reminders; CSV, Excel, PDF and print exports |
| **WhatsApp** | Manual `wa.me` links logged as *Opened* until confirmed; official Meta Cloud API automatic mode with consent, templates, retries and dedupe |
| **Auth & admin** | Super Admin / Admin roles, PBKDF2 password hashing, expiring sessions, per-action permissions, forced first-login password change, last-super-admin protection |
| **Audit** | Append-only audit log for sign-ins, money movements, plan changes, settings, admin changes and rejected actions |
| **Settings** | Business identity, currency, invoice numbering, reminder windows, consent policy, security, backups — stored in the Sheets `Settings` tab |
| **Backups** | Drive copy of the workbook before destructive migrations and on demand, with retention pruning |

The design is a premium dark athletic theme (charcoal + forest green + lime) and is responsive on
desktop, tablet and mobile.

---

## Architecture

```
┌──────────────────────────────┐        POST (text/plain JSON)        ┌──────────────────────────────┐
│  React SPA (Vite + TS)       │ ───────────────────────────────────► │  Google Apps Script Web App   │
│  TanStack Query, RHF + Zod   │ ◄─────────────────────────────────── │  Code.gs router               │
│  sessionStorage token only   │        {success,data,error,meta}     │  Auth / validation / LockService │
└──────────────────────────────┘                                      └──────────────┬───────────────┘
                                                                                     │
                                                                      ┌──────────────▼───────────────┐
                                                                      │  Google Sheets workbook      │
                                                                      │  Members · Plans · Billing … │
                                                                      │  Admins · Sessions · Audit   │
                                                                      └──────────────────────────────┘
                                                                                     │
                                                                      ┌──────────────▼───────────────┐
                                                                      │ Drive backups · Meta Cloud API│
                                                                      └──────────────────────────────┘
```

- The **browser never sees** the spreadsheet ID, password hashes, session hashes or the WhatsApp token.
- Every write is wrapped in `LockService` and (for create/renew/payment actions) an idempotency key,
  so a double-click or retry cannot duplicate a member, membership, invoice, payment or expense.
- The frontend is a pure client: no mock data, no local persistence of business records.

---

## Quick start (local)

Requirements: **Node.js 20+** and npm.

```bash
npm install

# 1. Seed the local mock database (runs the real .gs files on a Node mock of Apps Script)
npm run seed:dev

# 2. Run the mock API (port 8787) and Vite (port 5173) together
npm run dev
```

Open <http://localhost:5173> and sign in with a development account below.

The local dev server executes the actual files in `apps-script/` against an in-memory/local mock of
`SpreadsheetApp`, `PropertiesService`, `LockService`, `DriveApp`, `Utilities` and `UrlFetchApp`.
Production uses the real Apps Script runtime with a real Google Sheet.

> Do **not** copy `.dev-data` or the development credentials to production. They exist only for QA.

---

## Development credentials

These are created by `npm run seed:dev` and are **local-only**:

| Role | Email | Password |
| --- | --- | --- |
| Super Admin (owner) | `owner@newwarriors.gym` | `Warriors#Gym2026` |
| Admin (front desk) | `desk@newwarriors.gym` | `Reception#Gym26` |

Local setup token: `NWG-DEV-SETUP-TOKEN-2026`.

Production has no default credentials. You create the first Super Admin through the first-run
bootstrap screen using a strong `SETUP_TOKEN` that you set yourself in Script Properties.

---

## Available scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run mock Apps Script API + Vite dev server together |
| `npm run dev:api` | Mock API only (`http://127.0.0.1:8787`) |
| `npm run dev:web` | Vite only (`http://localhost:5173`) |
| `npm run seed:dev` | Reset and seed the local dev database |
| `npm test` | Backend test suite (runs the real `.gs` files on the mock) |
| `npm run test:watch` | Vitest watch mode |
| `npm run typecheck` | TypeScript project check |
| `npm run build` | Typecheck + production build into `dist/` |
| `npm run build:apps-script` | Regenerate `apps-script/Code.gs` from split `.gs` modules (edit modules, then rebuild) |
| `npm run preview` | Preview the production build |
| `npm run e2e` | Playwright smoke test (needs the dev servers running) |

The Playwright config uses the locally installed Google Chrome (`channel: "chrome"`). If Chrome is not
available, install Chromium with `npx playwright install chromium` and set `E2E_CHANNEL=` (empty) or
edit `playwright.config.ts`.

---

## Project structure

```
.
├─ apps-script/                 # The entire backend (deploy this folder to Apps Script)
│  ├─ appsscript.json           # Web app config: Asia/Kolkata, execute as deployer, anonymous access
│  ├─ Code.gs                   # doGet / doPost, action router, idempotency, permissions
│  ├─ Config.gs                 # Canonical schemas, settings definitions, action → permission map
│  ├─ Utils.gs                  # Validation, money/date/phone helpers, hashing, pagination
│  ├─ Database.gs               # Sheet access, IDs, settings, initialization, triggers
│  ├─ Migration.gs              # Legacy workbook inspection, header aliasing, safe migration
│  ├─ Backup.gs                 # Drive backup + retention
│  ├─ Auth.gs                   # PBKDF2, sessions, bootstrap, login, admin CRUD
│  ├─ Audit.gs                  # Append-only audit log
│  ├─ Settings.gs               # Typed settings read/update
│  ├─ Members.gs                # Member CRUD, soft delete/restore
│  ├─ Plans.gs                  # Plan CRUD, renaming propagation
│  ├─ Billing.gs                # Invoices, payments, receipts, recalculation
│  ├─ Memberships.gs            # Create / renew / extend / cancel memberships
│  ├─ Expenses.gs               # Expense CRUD
│  ├─ Reports.gs                # Dashboard + all report types
│  └─ WhatsApp.gs               # Manual links, Cloud API, scheduler, reminder log
│
├─ src/                         # React frontend
│  ├─ components/               # UI primitives, layout, forms, guards, password change
│  ├─ lib/                      # API client, auth context, types, hooks, exports, formatting
│  ├─ pages/                    # All screens (login, dashboard, members, billing, reports, admin…)
│  ├─ App.tsx                   # Routes + permission gates
│  └─ index.css                 # Tailwind theme tokens + print styles
│
├─ scripts/
│  ├─ mock.mjs                  # Node implementation of the Apps Script services
│  ├─ dev-server.mjs            # Local HTTP wrapper around doPost/doGet
│  ├─ dev-seed.mjs              # Deterministic local seed (plans, admins, members, invoices…)
│  ├─ test-backend.mjs          # 10 end-to-end backend tests
│  ├─ inspect_workbook.py       # Read-only legacy workbook inspector
│  └─ workbook_report.json      # Output of the inspection
│
├─ tests/e2e/                   # Playwright smoke tests
├─ docs/                        # Sheets, WhatsApp, testing, security and API documentation
├─ New_Warriors_Gym_Database.xlsx  # Original workbook (source of truth for migration)
├─ .env.example                 # Frontend environment template
├─ DEPLOYMENT.md                # Step-by-step production deployment
└─ README.md
```

---

## API model

Every request is a `POST` to the Web App `/exec` URL with `Content-Type: text/plain` and a JSON body:

```json
{ "action": "getMembers", "sessionToken": "…", "search": "arun", "page": 1 }
```

Every response uses the same envelope:

```json
{ "success": true, "data": { … }, "meta": { "requestId": "req_…", "timestamp": "…", "durationMs": 42 } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": { "field": "phone" } }, "meta": { … } }
```

- `login`, `bootstrap` and `authStatus` are public. Everything else requires a valid session token and
  the permission mapped in `Config.gs`.
- Unknown actions return `UNKNOWN_ACTION`; expired sessions return `UNAUTHENTICATED` / `SESSION_EXPIRED`.
- `GET /exec` (and `GET /exec?action=authStatus`) is a read-only health/first-run probe.

See [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) for every action.

---

## Business rules that are enforced by the backend

- **Money is validated server-side.** Discounts cannot exceed the subtotal, tax is rounded to 2 dp,
  totals are recomputed, and a payment can never exceed the invoice balance.
- **History is immutable.** Renewing never edits the previous membership. It creates a new membership
  row linked by `Previous Membership ID`, a new invoice and separate payment rows. The member's current
  plan/expiry is derived from the newest membership.
- **Duplicate renewals are blocked** by a continuation check plus an idempotency key.
- **No stacked future memberships** and no renewal of a membership whose start date is in the future.
- **Fixed-duration plans cannot change duration** after creation; create a new plan instead. Renaming a
  plan updates memberships/history references safely.
- **Members are soft-deleted** (`Deleted At`) and can be restored; membership/invoice/payment rows are
  never deleted by initialization.
- **First run is locked down.** Bootstrap only works with the configured `SETUP_TOKEN`, and the token is
  deleted immediately after the first Super Admin is created.
- **The last active Super Admin cannot be disabled or demoted.**
- **A message is never reported as sent without confirmation.** Manual links log `Opened`; only an
  explicit confirmation or an accepted Meta API response moves a reminder to `Sent`/`Delivered`.

---

## Documentation

| Document | Contents |
| --- | --- |
| [`DEPLOYMENT.md`](DEPLOYMENT.md) | Create the Sheet, deploy Apps Script, configure properties, build and host the frontend, first-run bootstrap, updates and rollback |
| [`docs/GOOGLE_SHEETS_SETUP.md`](docs/GOOGLE_SHEETS_SETUP.md) | Sheet/column reference, migration behaviour, what not to edit, backup advice |
| [`docs/WHATSAPP_SETUP.md`](docs/WHATSAPP_SETUP.md) | Manual vs Cloud API, Meta setup, templates, consent, scheduler, retries, troubleshooting |
| [`docs/TESTING_CHECKLIST.md`](docs/TESTING_CHECKLIST.md) | Automated tests + a manual QA checklist for every module |
| [`docs/SECURITY_AND_BACKUP.md`](docs/SECURITY_AND_BACKUP.md) | Auth model, permissions, secret handling, audit, backup/restore and incident response |
| [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) | Every API action, payload and permission |
| [`scripts/workbook_report.json`](scripts/workbook_report.json) | Machine-readable inspection of the original workbook |

---

## Security highlights

- Passwords: **PBKDF2-HMAC-SHA256** with per-user random salt and configurable iterations
  (`PASSWORD_ITERATIONS`, default 12,000). No plaintext password is ever stored or logged.
- Sessions: 256-bit random tokens; only a SHA-256 hash is stored in the `Sessions` sheet. Tokens live in
  `sessionStorage`, expire automatically and are revoked on logout, password change or admin disable.
- Every protected action is re-authorised on the server, independent of the UI.
- Login lockout after repeated failures; audit entries for logins, failures, denials and money movements.
- Spreadsheet writes are guarded against formula injection; exports escape CSV/Excel formulas.
- Secrets live only in **Script Properties**, never in the sheet, the repo, or API responses.
- The Web App is deployed as “execute as me” with anonymous access because the app has its own session
  authentication; the Sheet itself is never shared publicly.

Details and the incident-response runbook: [`docs/SECURITY_AND_BACKUP.md`](docs/SECURITY_AND_BACKUP.md).

---

## Deployment in one paragraph

Copy the workbook to Drive, create an Apps Script project with the files in `apps-script/`, set
`SPREADSHEET_ID` and `SETUP_TOKEN` in Script Properties, run `initializeDatabase()` once, deploy the
Web App to `/exec`, then build the frontend with `VITE_API_URL` pointing at that URL and host `dist/`.
Open the app, run first-time setup with the setup token, set plan prices, and configure WhatsApp.
The full click-by-click version is in [`DEPLOYMENT.md`](DEPLOYMENT.md).

---

## Known constraints

- **WhatsApp automatic mode requires Meta approval.** Without an approved template, phone number ID and
  permanent access token, the app correctly stays in manual mode. It will not fake a delivery.
- Apps Script has execution quotas (≈6 min per run, daily quotas per account). The scheduler processes a
  limited batch per run and records the rest for the next hour; `dailyLimit` caps sends.
- The system is designed for a single gym and a handful of concurrent staff accounts. `LockService`
  serializes writes; heavy bulk imports should be done through the provided scripts, not by hand.
- Google Sheets is not a relational database. The backend validates references, but direct manual edits
  to the Sheet can still break invariants. Treat the Sheet as read-only for day-to-day operations.
