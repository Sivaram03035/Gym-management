# Deployment Guide

This guide takes you from the files in this repository to a working production system:

**Google Sheet (database) → Apps Script Web App (API) → static React build (UI) → first-run setup**

Time required: about 30–45 minutes, most of it Google authorization and hosting.

---

## 0. Before you start

You need:

- A Google account that owns the gym workbook (use a dedicated account such as
  `admin@newwarriors.gym`, not a personal account you might lose).
- Node.js 20+ and npm on the machine that builds the frontend.
- Access to a static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages, Google Cloud Storage,
  or any web server). The UI is a static SPA.
- Optional: the [clasp](https://github.com/google/clasp) CLI for pushing Apps Script code from the
  terminal: `npm install -g @google/clasp`.

> Keep the original `New_Warriors_Gym_Database.xlsx` safe. Migration reads it, but the live database
> will be a **Google Sheets** copy. Take a Drive copy before the first initialization.

---

## 1. Create the live spreadsheet

1. Upload `New_Warriors_Gym_Database.xlsx` to Google Drive.
2. Open it with Google Sheets → **File → Save as Google Sheets**.
3. Rename it to something explicit, e.g. `New Warriors Gym — LIVE Database`.
4. Do **not** share this file publicly. Only the owner account (and the Apps Script deployer) needs
   edit access.
5. Note the spreadsheet ID from the URL:

   ```
   https://docs.google.com/spreadsheets/d/ 1AbCdEfGhIjKlMnOpQrStUvWxYz  /edit
                                          └──────── this is SPREADSHEET_ID ────────┘
   ```

The first initialization will:

- keep the existing tabs and rows,
- detect the legacy headers (title/instructions above the header row are tolerated),
- map legacy columns to the canonical schema,
- skip blank template rows and archive duplicates/anomalies in `_Migration Issues`,
- create a Drive backup before rewriting,
- add the system tabs (`Admins`, `Sessions`, `Audit Log`, `Request Keys`, `_Meta`, `Guide`) and
  the canonical headers.

It **never deletes member, membership, invoice, payment or expense data**.

---

## 2. Create the Apps Script project

### Option A — bound to the spreadsheet (simplest)

1. Open the live Google Sheet.
2. **Extensions → Apps Script**. A script bound to this spreadsheet is created.
3. In **Project Settings**, enable **Show `appsscript.json` manifest file**.
4. Create one script file per file in `apps-script/` (same base name, `.gs`) and paste the contents.
   Replace the generated `appsscript.json` with `apps-script/appsscript.json`.
5. Because the script is bound, you can leave `SPREADSHEET_ID` unset.

### Option B — standalone project with clasp (recommended for updates)

```bash
cd "apps-script"
npx clasp login
npx clasp create --type webapp --title "New Warriors Gym API" --rootDir .
# If clasp asks for a parent, choose "standalone"; then note the generated .clasp.json
npx clasp push
```

If you create a standalone project, set `SPREADSHEET_ID` in step 3.

> `appsscript.json` sets timezone **Asia/Kolkata**, runtime **V8**, web app access
> **ANYONE_ANONYMOUS**, execution as **USER_DEPLOYING**, and the required scopes
> (Sheets, Drive, external requests, triggers, script storage).

### Files to include

All 16 `.gs` files in `apps-script/` plus `appsscript.json`. Do not omit `Utils.gs`,
`Config.gs` or `Migration.gs` — every other file depends on them.

---

## 3. Set Script Properties

In the Apps Script editor: **Project Settings → Script Properties → Add script property**.

| Property | Required | Value |
| --- | --- | --- |
| `SPREADSHEET_ID` | Only for standalone scripts | The ID from step 1 |
| `SETUP_TOKEN` | Yes, for first run | A long random string (40+ chars). This is the one-time secret used to create the first Super Admin. Delete it automatically after bootstrap — no manual action needed. |
| `PASSWORD_ITERATIONS` | Optional | PBKDF2 iterations. Default `12000`. Raise it (e.g. `21000`) on a fast account if login latency allows. Existing hashes store their own iteration count, so changing this does not lock anyone out. |
| `WHATSAPP_ACCESS_TOKEN` | Only for automatic WhatsApp | Meta permanent access token. You can also set it later from the app UI (recommended), which writes this property for you. |

Generate a setup token locally:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Never commit these values. They are not in the repository and must not be placed in the frontend.

---

## 4. Authorize and initialize

1. In the Apps Script editor, select the function **`initializeDatabase`** and click **Run**.
2. Approve the OAuth consent screen for the owner account:
   - Google Sheets (read/write)
   - Google Drive (create backups)
   - External requests (WhatsApp Cloud API)
   - Triggers (hourly reminders, daily maintenance)
3. Check **Execution log**. A successful run reports the sheets checked/created and any migration
   warnings.
4. Open the spreadsheet and confirm:
   - a `Guide` tab explains the structure,
   - `_Meta` contains `schema_version = 2.0.0`,
   - `Plans` contains Monthly / Quarterly / Half-Yearly / Yearly / Custom with **₹0** prices,
   - your original members (if any) are present with normalized headers.

If initialization stops with `CONFIG_ERROR`, verify `SPREADSHEET_ID`, that the file is a Google Sheet
(not an `.xlsx`), and that the deployer owns or can edit it.

### Triggers

Initialization installs the two time-based triggers automatically:

| Trigger | Schedule | Purpose |
| --- | --- | --- |
| `processScheduledReminders` | hourly | Automatic WhatsApp reminders (only acts when mode is `automatic` and API is configured) |
| `runDailyMaintenance` | daily ~02:00 Asia/Kolkata | Session pruning, request-key pruning, member status refresh, backup retention |

Verify under **Triggers** (clock icon). If authorization was interrupted, run `initializeDatabase`
again — triggers are created only if missing.

---

## 5. Deploy the Web App

1. **Deploy → New deployment**.
2. Select type **Web app**.
3. Configuration:

   | Setting | Value |
   | --- | --- |
   | Description | `New Warriors Gym API v1` |
   | Execute as | **Me (the owner account)** |
   | Who has access | **Anyone** |

   “Anyone” is required so the static frontend can call the API without Google sign-in. The API has
   its own authentication — the sheet is not exposed, and every request needs a valid session token
   except `login` / `bootstrap` / `authStatus`.
4. **Deploy**, then copy the **Web app URL** ending in `/exec`.

Test it in a browser:

```
https://script.google.com/macros/s/XXXXXXXX/exec
```

You should see JSON similar to:

```json
{"success":true,"data":{"status":"ok","name":"New Warriors Gym & Fitness Zone","version":"1.0.0",…}}
```

If you see an HTML login page instead, the access setting is wrong. If you see an authorization
error, re-run `initializeDatabase` from the editor and approve scopes.

> Keep the deployment ID. When you update code, use **Manage deployments → Edit → New version** on the
> *same* deployment so the `/exec` URL does not change.

---

## 6. Build and host the frontend

### 6.1 Configure the API URL

Create `.env.local` locally (never commit it):

```bash
VITE_API_URL=https://script.google.com/macros/s/XXXXXXXX/exec
```

For production, set the same variable in your host’s build environment. The app **fails loudly** at
startup if `VITE_API_URL` is missing in a production build — that is intentional, so a misconfigured
deploy can never silently point at a fake API.

### 6.2 Build

```bash
npm ci
npm run build
```

Output is in `dist/`. It is a static SPA; no Node server is required in production.

### 6.3 Host

Any static host works. Two requirements:

1. Serve `dist/` over HTTPS.
2. Rewrite unknown paths to `index.html` (SPA routing).

Examples:

**Netlify** — `netlify.toml`:

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

Set `VITE_API_URL` under **Site settings → Environment variables**, then redeploy.

**Vercel** — framework preset “Vite”, build `npm run build`, output `dist`; add a rewrite of
`/(.*)` → `/index.html`. Set the env var in Project Settings.

**Cloudflare Pages** — build command `npm run build`, output `dist`; add a SPA fallback
(`/* → /index.html 200`).

**Nginx**:

```nginx
location / {
  try_files $uri $uri/ /index.html;
}
```

### 6.4 CORS / request format

The client posts JSON with `Content-Type: text/plain` to avoid a CORS preflight. Apps Script answers
with `ContentService` JSON and permissive headers. Do not switch the request to
`application/json` unless you proxy it through your own server; browsers will preflight and Apps
Script will not answer the `OPTIONS` request.

---

## 7. First-run setup

1. Open the deployed frontend URL.
2. The login screen detects that no Super Admin exists and shows **First-time setup**.
3. Enter:
   - `SETUP_TOKEN` (from step 3),
   - owner full name,
   - owner email (e.g. `owner@newwarriors.gym`),
   - a strong password (10+ chars, upper, lower, number, symbol, not containing the email name).
4. Submit. The backend creates the Super Admin, deletes `SETUP_TOKEN`, and signs you in.
5. If the setup form says the database is not initialized, return to the Apps Script editor and run
   `initializeDatabase()` once, then reload.

From this point the setup screen is permanently disabled unless you deliberately add `SETUP_TOKEN`
back **and** all admins are removed (not recommended).

---

## 8. Configure the gym

Do these in order:

1. **Settings → Business** — gym name, address, phone, email, currency `INR`, timezone
   `Asia/Kolkata`, invoice prefix/number format, invoice footer.
2. **Plans** — set real prices for Monthly / Quarterly / Half-Yearly / Yearly. Edit durations only if
   your business differs (fixed plans cannot change duration later; create a new plan instead).
   Custom plans keep 0 days and ask for duration/price at membership creation.
3. **Settings → Billing** — default tax %, whether discounts are allowed, receipt wording.
4. **Settings → Reminders** — expiry window (days before expiry), payment reminder days, daily send
   limit, consent requirement.
5. **Admins** — create staff accounts. They receive a temporary password and must change it at first
   sign-in. Grant only the permissions they need (default: members, memberships, invoices, payments,
   expenses, reminders).
6. **WhatsApp** — leave in manual mode until you have completed
   [`docs/WHATSAPP_SETUP.md`](docs/WHATSAPP_SETUP.md). Manual mode is fully functional on day one.
7. **Backups** — confirm backup is enabled and run **Run backup now** once to verify Drive access.

---

## 9. Updating the system later

### Backend / Apps Script

1. Push or paste the changed files.
2. Run `initializeDatabase()` if the schema version changed. It adds missing sheets/columns and never
   deletes business rows.
3. **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy.** The `/exec` URL
   stays the same.
4. Verify with a GET health request and one real action from the UI.

### Frontend

1. Rebuild with the same `VITE_API_URL`.
2. Publish the new `dist/`.
3. Hard-refresh once (the app has hashed asset names, so stale caches are rare).

### Schema migrations

Migration is automatic and idempotent. Before a rewrite it creates a Drive backup (when backups are
enabled). Review `_Migration Issues` after any import; each row records the sheet, row number, reason
and raw data so nothing is silently lost.

---

## 10. Rollback

**Code:** Manage deployments → select the previous version → **Deploy**. The URL is unchanged.

**Data:** open the `New Warriors Gym Backups` folder in Drive, pick the timestamped copy, and restore
it (File → Make a copy → replace the live file, then re-point `SPREADSHEET_ID` if the ID changed).
Practice a restore once on a copy before you need it for real.

---

## 11. Production checklist

- [ ] Live Sheet is a Google Sheet owned by the gym account, not shared publicly.
- [ ] `SPREADSHEET_ID` points to the live Sheet (standalone script).
- [ ] `SETUP_TOKEN` was set, then consumed by bootstrap (check Script Properties — it should be gone).
- [ ] `initializeDatabase()` completed with no unhandled errors.
- [ ] `_Meta.schema_version` = `2.0.0`.
- [ ] The two triggers exist.
- [ ] Web App deployed with *Execute as: Me*, *Access: Anyone*; `/exec` returns JSON.
- [ ] `VITE_API_URL` is set in the host and the build succeeds.
- [ ] SPA fallback rewrite works on a deep link (e.g. `/members`).
- [ ] Super Admin can sign in; a test Admin sees only permitted modules.
- [ ] Plan prices are set (defaults are ₹0 on purpose).
- [ ] A test member + membership + invoice + partial payment works end to end.
- [ ] Invoice print and PDF export look correct.
- [ ] CSV/Excel report exports open without formula warnings.
- [ ] Backup runs and appears in Drive.
- [ ] Manual WhatsApp link opens with a prefilled message and logs as *Opened*.
- [ ] Sign out, then confirm `/members` redirects to `/login`.
- [ ] Audit log shows the sign-ins and test actions.

For the full QA pass see [`docs/TESTING_CHECKLIST.md`](docs/TESTING_CHECKLIST.md).
