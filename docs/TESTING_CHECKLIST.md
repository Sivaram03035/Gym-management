# Testing Checklist

Two layers of verification are included:

1. **Automated** — backend tests that execute the real `.gs` files, plus browser smoke tests.
2. **Manual QA** — a structured pass for the behaviour a machine cannot judge (print output, visual
   layout, real WhatsApp/Meta responses, Sheets UI).

Run the automated checks after every meaningful change. Run the manual pass before go-live and after
any billing, auth or migration change.

---

## 1. Automated checks

### 1.1 Install and static checks

```bash
npm ci
npm run typecheck
npm run build
```

Expected: no TypeScript errors, a successful Vite build, output in `dist/`.

### 1.2 Backend suite (real Apps Script files on a Node mock)

```bash
npm test
```

Expected: **10 passing tests**. They cover:

- bootstrap, login, session and logout,
- plans, settings validation and default pricing,
- members → memberships → invoices → payments end to end,
- expenses, dashboard and reports,
- manual WhatsApp reminders distinguishing *Opened* from confirmed *Sent*,
- admin roles, permissions and last-super-admin protection,
- idempotency keys preventing double writes,
- legacy workbook migration preserving data, aliasing headers and flagging anomalies,
- automatic WhatsApp respecting consent, mode and deduplication,
- unconfigured API and forbidden actions never being faked.

### 1.3 Browser smoke tests

Start the API and web server first:

```bash
npm run seed:dev
npm run dev
# in a second terminal, once Vite is ready:
npm run e2e
```

Expected: **6 passing tests**:

- owner signs in and opens every module with no uncaught browser errors,
- unknown authenticated route renders 404,
- signed-out visitor is redirected to login,
- Add Member renders its form,
- Reports runs a financial report,
- Add Member creates a member with a Monthly membership and partial payment, lands on the
  member profile and shows the `Partial` invoice (this also guards the profile's hook order).

> The Playwright config uses installed Chrome. If unavailable:
> `npx playwright install chromium` and remove `channel` from `playwright.config.ts`.

### 1.4 Production build sanity

```bash
npm run build
npm run preview
```

Open the preview URL with `VITE_API_URL` pointing at a real deployment. Confirm sign-in works and no
console errors appear. A production build with no `VITE_API_URL` must **fail loudly** by design.

---

## 2. Manual QA checklist

Use a scratch copy of the workbook for destructive tests. Create at least: one active member, one
expired member, one member without consent, one invoice with a partial payment and one overdue invoice.

### 2.1 Authentication & sessions

- [ ] Login page shows the gym brand, logo and no placeholder links.
- [ ] Wrong password shows a clear error and does not reveal whether the email exists.
- [ ] Repeated wrong passwords lock the account and the lock is visible to a Super Admin.
- [ ] Successful login lands on the dashboard and shows the correct role.
- [ ] New admin signs in with the temporary password, is forced to change it, and cannot use other
      modules until the change succeeds.
- [ ] Password rules reject: short, no symbol, no digit, and passwords containing the email name.
- [ ] `sessionStorage` holds the token; `localStorage` does not. Reload keeps the session.
- [ ] Closing the tab and reopening requires sign-in.
- [ ] Logout clears the session; the back button cannot restore a protected page.
- [ ] Disabling an admin revokes their session on the next request.
- [ ] The last active Super Admin cannot be disabled or demoted (backend rejects it).
- [ ] First-run setup only works with the correct `SETUP_TOKEN`; after bootstrap the token is gone.

### 2.2 Dashboard

- [ ] KPI cards match the sheets (active members, expiring, collections, outstanding, expenses, net).
- [ ] Charts render and have empty states when there is no data.
- [ ] “Expiring soon” and recent payment lists link to the right records.
- [ ] Figures refresh after adding a member/payment (invalidate + reload).

### 2.3 Members

- [ ] Create a member with required fields; validation blocks blank name/phone.
- [ ] Duplicate phone is detected (or intentionally allowed with a clear warning, per current rules).
- [ ] Search by name, member ID and phone works; filters combine; pagination is correct.
- [ ] Edit updates the row and the audit log records before/after values.
- [ ] Archive (soft delete) removes the member from active lists but keeps history.
- [ ] Restore brings the member back with memberships, invoices and payments intact.
- [ ] WhatsApp consent toggle stores consent + date and is reflected in reminders.
- [ ] Member profile tabs show memberships, invoices, payments and reminders for the right member.
- [ ] Mobile layout: cards/table remain usable; no horizontal overflow.

### 2.4 Plans

- [ ] Default plans exist with **₹0** prices (proving no price is assumed).
- [ ] Only a Super Admin can open Plans and save changes.
- [ ] Set a real price; it appears on new memberships and renewals.
- [ ] Duplicate plan name is rejected.
- [ ] Renaming a plan updates existing references without breaking history.
- [ ] Changing duration of a fixed plan is rejected; Custom keeps 0 days.
- [ ] Deactivating a plan hides it from new memberships but old records still show it.

### 2.5 Add member + first membership

- [ ] Create a member with an initial membership, invoice and full payment in one flow.
- [ ] The membership start/expiry dates are correct for the plan duration.
- [ ] The invoice total = price − discount + tax, and balance = 0 after full payment.
- [ ] With a partial payment, the invoice is `Partial` and the balance is correct.
- [ ] If the initial membership fails, the member record is not silently corrupted; the error is shown.
- [ ] Double-clicking submit creates only one member (idempotency).

### 2.6 Memberships & renewals

- [ ] New membership creates one membership row, one invoice and optional payment rows.
- [ ] Renewal keeps the previous row untouched and links `Previous Membership ID`.
- [ ] Renewal starts the day after the current expiry (or the configured rule) and does not overlap.
- [ ] Renewing twice for the same period is blocked.
- [ ] A future-dated membership cannot be renewed again (no stacked future memberships).
- [ ] Extend adds days and updates the member snapshot; cancel records reason and timestamp.
- [ ] Member status becomes Active/Expired correctly after each operation.
- [ ] History in the member profile shows every period in order.

### 2.7 Invoices & payments

- [ ] Invoice numbers are unique and follow the configured format.
- [ ] Discount cannot exceed subtotal; negative/NaN values are rejected.
- [ ] Tax percent produces the expected amount and rounds to 2 dp.
- [ ] Partial payment updates Paid/Balance/Status; overpayment is rejected by the backend.
- [ ] A payment cannot be recorded against a paid invoice.
- [ ] Standalone invoice works for a one-off charge.
- [ ] Invoice detail shows member, membership, payments and business details.
- [ ] Print view hides navigation and looks correct on A4.
- [ ] PDF download opens and matches the on-screen invoice.
- [ ] Receipt/print reflects the actual payment(s), not just the invoice total.
- [ ] Payments page filters by date/method/member and totals reconcile with invoices.
- [ ] Double-submitting a payment creates only one payment (idempotency).

### 2.8 Expenses

- [ ] Create an expense with date, category, amount, method and description.
- [ ] Amount must be > 0; future dates are rejected if the rule is enabled.
- [ ] Edit updates the row and audit log.
- [ ] Delete soft-deletes (row remains, excluded from totals).
- [ ] Summary cards and category/month charts match the table.
- [ ] CSV export respects the active filters.

### 2.9 Reports & exports

- [ ] Each of the six reports renders a summary and rows for a valid range.
- [ ] Empty ranges show a clear empty state, not a broken table.
- [ ] Financial report reconciles: collections − expenses = net.
- [ ] Outstanding report only includes unpaid/partial invoices with the correct balance.
- [ ] CSV opens in Excel/Sheets with correct columns and no formula execution (test a value starting
      with `=`, `+`, `-` or `@`).
- [ ] Excel export opens and preserves row count.
- [ ] PDF includes the title, range, summary and table; long tables paginate.
- [ ] Print matches the PDF content and does not clip columns.
- [ ] Date range validation prevents `from > to` and future end dates.

### 2.10 WhatsApp reminders

- [ ] Candidate list shows expiring memberships and outstanding invoices.
- [ ] Members without consent are marked; automatic sends skip them.
- [ ] “Open WhatsApp” opens a prefilled `wa.me` link and logs **Opened**.
- [ ] The message text includes the member name, plan/expiry or invoice/balance correctly.
- [ ] “Mark sent” changes the log to **Sent** with the confirming admin.
- [ ] Refreshing does not duplicate log rows for the same open action.
- [ ] Reminder logs filter by status/mode/type/date and export to CSV.
- [ ] Automatic mode without a token/phone ID stays skipped with a clear reason.
- [ ] With test credentials, “Send test” reports Meta acceptance or the exact API error.
- [ ] `processScheduledReminders` respects mode, send hour, daily limit, retry limit and dedupe.
- [ ] A forced run from the UI does not bypass consent or dedupe.

### 2.11 Admins, audit & settings

- [ ] New admin gets a temporary password and is forced to change it.
- [ ] Permission toggles actually block modules in the UI **and** the backend.
- [ ] An Admin without `reports` cannot call `getReports` directly (test with curl/Postman).
- [ ] Audit log records: login, failed login, member create/update/delete, plan change, invoice,
      payment, expense, settings change, admin change, backup and WhatsApp actions.
- [ ] Audit filters (`actionFilter`, module, result, date, search) work; details expand.
- [ ] Audit rows cannot be edited or deleted from the app.
- [ ] Settings save validates types/ranges and rejects unknown keys.
- [ ] Business name/address/currency changes flow into invoices and messages.
- [ ] “Check / upgrade sheets” never deletes business rows and reports warnings.
- [ ] “Run backup now” creates a Drive file and updates the last-backup status.
- [ ] Schema/app versions are visible and correct.

### 2.12 Cross-cutting UX

- [ ] Every page has loading, error, success and empty states.
- [ ] Network failure shows a retry action, not a blank screen.
- [ ] Buttons show loading and cannot be double-submitted.
- [ ] Toasts are readable and disappear; errors are actionable.
- [ ] Keyboard navigation works in modals; Escape closes them; focus is trapped/restored.
- [ ] Mobile (360px) and tablet (768px): navigation, tables, modals and forms remain usable.
- [ ] Print preview of an invoice has no app chrome.
- [ ] No `console.error`/uncaught exceptions during the full pass.
- [ ] No secrets appear in the browser bundle, network responses or console.
- [ ] The app never shows hardcoded sample members/payments as if they were real.

---

## 3. Security spot checks

- [ ] `/exec` GET returns health JSON, not spreadsheet contents.
- [ ] Calling a protected action without a token returns `UNAUTHENTICATED`.
- [ ] Calling an admin-only action as an Admin returns `FORBIDDEN`.
- [ ] An expired/revoked token returns `SESSION_EXPIRED` and the UI returns to login.
- [ ] `initializeDatabase` and `runBackup` require a Super Admin.
- [ ] The `Admins` sheet shows PBKDF2 hashes, never plaintext.
- [ ] The `Sessions` sheet stores hashes, not raw tokens.
- [ ] The WhatsApp token is only in Script Properties.
- [ ] A cell value beginning with `=` is stored safely and exported escaped.
- [ ] Two simultaneous payment submissions do not double-charge (idempotency + lock).

---

## 4. Migration regression test

Use a copy of `New_Warriors_Gym_Database.xlsx` with a few real rows added:

- [ ] Existing members/memberships/invoices are imported with correct values.
- [ ] Legacy headers such as `Phone / WhatsApp`, `Price (₹)`, `Invoice No.` are mapped.
- [ ] Blank template rows and starter formulas are skipped.
- [ ] The duplicate “Yearly” plan is handled without breaking references; issues are recorded.
- [ ] Settings from the legacy key/value tab are normalized to canonical keys.
- [ ] A Drive backup is created before the rewrite.
- [ ] Running initialization a second time adds nothing and deletes nothing.
- [ ] `_Migration Issues` lists anything ambiguous with row numbers and raw data.
- [ ] Dashboard formulas work after migration.

---

## 5. Sign-off

| Area | Tester | Date | Result |
| --- | --- | --- | --- |
| Automated suite (typecheck/build/backend/e2e) | | | |
| Auth & permissions | | | |
| Members & memberships | | | |
| Billing & payments | | | |
| Expenses & reports/exports | | | |
| WhatsApp (manual) | | | |
| WhatsApp (automatic, if enabled) | | | |
| Admin, audit & settings | | | |
| Backup & restore | | | |
| Mobile & print | | | |

Go live only when the automated suite is green, no blocker remains in the manual pass, and a verified
backup exists.
