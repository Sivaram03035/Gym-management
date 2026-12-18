# WhatsApp Reminder Setup

The system supports two modes, and it never blurs the line between them:

| Mode | How it works | What the log says |
| --- | --- | --- |
| **Manual** (default) | Opens `wa.me` with a prefilled message for a staff member to send from their own WhatsApp | `Opened` → `Sent` only after a human confirms |
| **Automatic** | Sends through the official **Meta WhatsApp Cloud API** using an approved template | `Sent` only after Meta accepts the message; failures are `Failed` with the error |
| **Disabled** | Candidates are still visible, but no links/automatic sends are produced | — |

There is **no unofficial automation**, no browser scripting, and no “probably sent” status.

---

## 1. Manual mode (works immediately, no Meta account)

Manual mode is the safe default and needs no configuration.

1. Open **WhatsApp reminders**.
2. Members who are expiring within the reminder window, or who owe money, appear as candidates.
3. Press **Open WhatsApp**. The backend:
   - validates the member's phone/WhatsApp number,
   - builds the message from the configured templates,
   - writes a `Reminder Log` row with status **Opened**,
   - returns a `wa.me` link which the browser opens in a new tab.
4. Send the message in WhatsApp, then return to the app and press **Mark sent**.
   - This records *your confirmation*, not a delivery receipt.
5. The same confirmation is available from **Reminder logs**.

### Consent

`Settings → Reminders → reminder_require_consent` (default **on**) excludes members without recorded
WhatsApp consent from automatic sends. Manual mode still shows a “No WhatsApp consent” badge so staff
can ask for consent before messaging.

### Phone numbers

- Numbers are normalized with the configured country code (`91` for India).
- 10-digit local numbers become `91XXXXXXXXXX`.
- Invalid or missing numbers disable the action for that member.

---

## 2. Automatic mode — Meta Cloud API prerequisites

Automatic mode requires **all** of the following. Until then the scheduler safely skips and reports
why; it never falls back to unofficial sending.

1. A **Meta Business portfolio** (business.facebook.com).
2. A **WhatsApp Business Account (WABA)** with a phone number that is not already on the WhatsApp
   consumer app.
3. A **system user** with a **permanent access token** that has `whatsapp_business_messaging` and
   `whatsapp_business_management` permissions.
4. The **Phone number ID** (not the phone number itself) from *WhatsApp → API Setup*.
5. Two **approved message templates** in the chosen language.

### 2.1 Get the phone number ID and token

In Meta App Dashboard → **WhatsApp → API Setup**:

- Copy **Phone number ID** (a long numeric id).
- Create a permanent token: **Business settings → Users → System users → Add → Generate token**, select
  the app and the two WhatsApp permissions. Copy it once — Meta will not show it again.

Store the token with the app, not in a file:

- **WhatsApp reminders → Configuration → Meta access token → Save**, or
- Apps Script → Project Settings → Script Properties → `WHATSAPP_ACCESS_TOKEN`.

The token is written to Script Properties and never returned by the API.

### 2.2 Create templates

The backend sends template messages with **body parameters only** (no header/footer variables).
Create templates whose body has exactly these variables, in this order:

**Expiry template** (default name `membership_expiry_reminder`, 4 variables):

```
Hi {{1}}, your {{2}} membership at New Warriors Gym & Fitness Zone expires on {{3}} ({{4}} days left).
Please renew at the front desk or reply here.
```

**Payment template** (default name `payment_reminder`, 3 variables):

```
Hi {{1}}, invoice {{2}} has an outstanding balance of ₹{{3}}. Kindly clear it at the front desk.
```

Approve them for the language you configure (e.g. `en`, or `en_US`). If Meta requires a category,
**Utility** is appropriate for both.

> The names and language in the app must match the approved template exactly. Rename in
> **WhatsApp reminders → Configuration** if yours differ.

### 2.3 Configure the app

Go to **WhatsApp reminders → Configuration** (Super Admin only):

| Field | Value |
| --- | --- |
| Mode | `Automatic (Meta Cloud API)` |
| Phone number ID | From Meta |
| API version | `v23.0` (or your app's supported version) |
| Expiry template | e.g. `membership_expiry_reminder` |
| Payment template | e.g. `payment_reminder` |
| Template language | e.g. `en` |
| Require recorded consent | On (recommended) |
| Daily limit | e.g. 50 |
| Retry limit | e.g. 3 |
| Access token | Paste once, save |
| Test phone | Send a test message and confirm receipt |

The **Send test** action uses the expiry template with sample values
(`Test Member`, `Monthly`, today, `5`). If Meta rejects it, the exact HTTP error is shown — usually a
template/variable/language mismatch or a token permission issue.

### 2.4 Scheduler behaviour

Initialization installs an **hourly** trigger for `processScheduledReminders`.

On each run, automatic sending:

1. Exits if mode is `manual`/`disabled` or if the token/phone number ID is missing.
2. Exits if it already ran today (unless forced from the UI).
3. Waits until `reminder_send_hour` (default 10:00 Asia/Kolkata).
4. Collects candidates:
   - memberships expiring within `reminder_days_before_expiry`,
   - unpaid/partial invoices overdue by the configured days.
5. Skips members without consent when consent is required, and members with invalid phones.
6. Enforces `dailyLimit` per run and `retryLimit` for failures.
7. **Deduplicates** using a stable key (member + reminder type + expiry/invoice + date bucket) stored in
   `Dedupe Key`. A member will not receive the same reminder twice.
8. Calls the Cloud API with the approved template.
9. Writes one row per attempt to `Reminder Log`, with `Provider Message ID`, `Attempt Count`,
   `Last Attempt At` and any `Error Details`.
10. Stores the last run time/result in Settings for the status panel.

You can force a run from the UI with **Run automatic now** (Super Admin). It is still limited by
consent, dedupe and the daily cap.

### 2.5 Delivery receipts

The app records Meta's **acceptance** as `Sent` and stores the provider message ID. It does not expose a
public webhook for delivery/read receipts. Therefore:

- `Sent` = Meta accepted the API request.
- `Delivered` / `Read` are supported statuses in the schema for future webhook integration or manual
  reconciliation, but the system does **not** claim them without evidence.

---

## 3. Status meanings

| Status | Meaning |
| --- | --- |
| `Opened` | A manual `wa.me` link was opened; nobody has confirmed sending yet |
| `Queued` | Automatic message reserved for a batch |
| `Sent` | Manual confirmation recorded, or Meta accepted the API message |
| `Delivered` | Supported value; only set with real delivery evidence |
| `Read` | Supported value; only set with real read evidence |
| `Failed` | API rejected the message; `Error Details` holds the reason |
| `Skipped` | Deliberately not sent (no consent, duplicate, limit, missing phone) |

---

## 4. Message content

Messages are built by `WhatsApp.gs` from Settings so you can edit wording without code:

- Gym name / business identity
- Expiry window and payment reminder wording
- Currency and date formatting

Keep messages short, factual and include the gym name. Do not include payment links unless you have
verified them. Manual messages are prefilled text — staff can edit before sending.

---

## 5. Cost and quotas

Meta charges for template messages outside the free service window, depending on category and country.
The app cannot know your balance. Keep `dailyLimit` conservative, monitor **Reminder logs → Failed**,
and test with a staff number before enabling automatic mode for all members.

Apps Script also has a daily URL-fetch quota. If you exceed it, the app logs a failed attempt and
retries on the next run up to `retryLimit`.

---

## 6. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| “Cloud API is not configured” | Missing token or phone number ID | Save both in Configuration |
| `HTTP 401` | Token expired/wrong permissions | Generate a new permanent token with WhatsApp permissions |
| `HTTP 400 … template` | Name/language mismatch or wrong variable count | Match the approved template exactly; expiry = 4 vars, payment = 3 |
| `HTTP 400 … recipient` | Number not on WhatsApp / wrong country code | Verify the number; check `whatsapp_country_code` |
| Messages never send | Mode is manual, before send hour, already ran today, or consent missing | Check the status panel and Reminder logs |
| Duplicate reminders | Dedupe key changed (e.g. expiry date edited) | Expected; review before deleting logs |
| Manual link does nothing | Popup blocked or no valid phone | Allow popups; fix the member's number |
| Test message fails but real sends work | Template variables differ | Align the test template/values |

Logs are append-only. To investigate, filter **Reminder logs** by status `Failed` and read
`Error Details`; the audit log also records configuration changes and tests.
