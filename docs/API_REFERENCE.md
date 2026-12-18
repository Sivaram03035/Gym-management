# API Reference

All calls are `POST` to the Apps Script Web App `/exec` URL with `Content-Type: text/plain` and a JSON
body. Authenticated calls include the session token returned by `login`.

```http
POST /exec
Content-Type: text/plain

{"action":"getMembers","sessionToken":"…","search":"arun","page":1}
```

```json
{ "success": true, "data": {…}, "meta": { "requestId": "req_…", "timestamp": "…", "durationMs": 42 } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": {…} }, "meta": {…} }
```

`GET /exec` returns health JSON. `GET /exec?action=authStatus` returns the first-run probe.

### Error codes

| Code | Meaning |
| --- | --- |
| `VALIDATION_ERROR` | A field failed validation; `details.field` names it |
| `UNAUTHENTICATED` | Missing/invalid session token |
| `SESSION_EXPIRED` | Session expired or was revoked |
| `FORBIDDEN` | Authenticated but lacks the permission |
| `NOT_FOUND` | Record does not exist (or is soft-deleted where relevant) |
| `CONFLICT` / `DUPLICATE` | Duplicate record, overlapping dates, reused request key |
| `PASSWORD_CHANGE_REQUIRED` | Temporary password must be changed first |
| `CONFIG_ERROR` | Server misconfiguration (sheet, token, ID) |
| `WHATSAPP_ERROR` | Meta API rejected or was unreachable |
| `BUSY` | Could not acquire the write lock; retry |
| `UNKNOWN_ACTION` | Unknown `action` value |

### Idempotency

`createMember`, `createMembership`, `renewMembership`, `extendMembership`, `createInvoice`,
`createPayment`, `createExpense`, `createAdmin` and `sendManualWhatsAppLink` accept an optional
`requestKey` (≤120 chars). Replaying the same key from the same admin returns the original response.

### Pagination

List endpoints accept `page` (1-based) and `pageSize` (max 5000). Responses include:

```json
"pagination": { "page": 1, "pageSize": 25, "total": 137, "totalPages": 6 }
```

---

## Public actions

| Action | Body | Returns |
| --- | --- | --- |
| `health` | — | `{status,name,version}` |
| `authStatus` | — | `{needsBootstrap,databaseInitialized,setupConfigured,setupInstructions,gymName}` |
| `bootstrap` | `setupToken, fullName, email, password` | `{token,expiresAt,user,initialized}` — only while no admin exists; consumes the setup token |
| `login` | `email, password` | `{token,expiresAt,user}`; may return `PASSWORD_CHANGE_REQUIRED` |

`user`: `{id, adminId, fullName, email, role, status, permissions[], mustChangePassword, lastLoginAt,
createdAt}`.

---

## Session & account

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `me` | any signed-in | — | `{user}` |
| `logout` | any signed-in | — | `{loggedOut:true}` |
| `changePassword` | any signed-in | `currentPassword, newPassword` | `{user}`; revokes other sessions |
| `getSettings` | any signed-in | — | see Settings |

---

## Dashboard

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getDashboard` | any signed-in | — | KPIs, charts, expiring members, recent payments, business identity |

Typical response keys: `business`, `metrics`, `charts` (`financial`, `members`, `planDistribution`,
`paymentMethods`), `upcomingExpiries`, `recentPayments`, `outstandingInvoices`, `alerts`,
`generatedAt`.

---

## Members

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getMembers` | `members` | `search,status,plan,gender,includeDeleted,expiringWithin,sortBy,sortDir,page,pageSize` | `{items,pagination,summary,filters}` |
| `getMemberById` | `members` | `memberId` | `{member,memberships,invoices,payments,reminders,stats}` |
| `createMember` | `members` | `fullName,gender,phone,whatsappNumber,address,dateOfBirth,joiningDate,emergencyContact,profileImageUrl,notes,whatsappConsent,consentDate,allowDuplicatePhone,initialMembership?` | `{member,membership?,invoice?,payment?}` |
| `updateMember` | `members` | `memberId` + editable fields | `{member}` |
| `deleteMember` | `members` | `memberId` | `{member}` (soft delete) |
| `restoreMember` | `members` | `memberId` | `{member}` |

`initialMembership` (optional, used by Add Member):

```json
{
  "plan": "Monthly",
  "startDate": "2026-01-10",
  "durationDays": 30,
  "planPrice": 1500,
  "discount": 0,
  "taxPercent": 0,
  "payment": { "amountPaid": 1500, "paymentMethod": "UPI", "transactionReference": "…", "paymentDate": "2026-01-10" }
}
```

---

## Plans

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getPlans` | `memberships` | `includeInactive` | `{items}` (`publicPlan[]` with usage counts) |
| `createPlan` | Super Admin | `name,durationDays,price,active,description` | `{plan}` |
| `updatePlan` | Super Admin | `planId,name,durationDays,price,active,description` | `{plan}` |

Rules: unique name, price ≥ 0, duration ≥ 0, Custom must keep 0 duration, fixed plans cannot change
duration after creation, renaming propagates.

---

## Memberships

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getMemberships` | `memberships` | `search,status,plan,type,memberId,from,to,page,pageSize` | `{items,pagination,summary,filters}` |
| `getMembershipById` | `memberships` | `membershipId` | `{membership,member,invoice,payments}` |
| `createMembership` | `memberships` | `memberId,planId/plan,startDate,durationDays?,planPrice?,discount?,taxPercent?,invoiceDate?,notes?,payment?` | `{membership,invoice,payment?,member}` |
| `renewMembership` | `memberships` | `memberId,previousMembershipId?,startDate?,planId/plan,planPrice?,discount?,taxPercent?,payment?` | `{membership,invoice,payment?,previousMembershipId}` |
| `extendMembership` | `memberships` | `membershipId,days` (or `durationDays`), optional `planPrice,discount,taxPercent,notes,invoiceDate,payment` | `{membership,invoice?,payment?}` |
| `cancelMembership` | `memberships` | `membershipId,reason` | `{membership}` |

`payment` shape: `{amountPaid, paymentMethod, transactionReference?, paymentDate?, notes?}`.

Renewal rules enforced: the previous row is untouched; a duplicate continuation is rejected; a
future-dated membership cannot be renewed again; overlapping periods are rejected; the new period links
via `Previous Membership ID`.

---

## Invoices

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getInvoices` | `invoices` | `search,paymentStatus,memberId,from,to,outstandingOnly,page,pageSize` | `{items,pagination,summary,members}` |
| `getInvoiceById` | `invoices` | `invoiceNumber` (or `invoiceId`) | `{invoice,member,membership,business}` |
| `createInvoice` | `invoices` | `subtotal,discount?,taxPercent?/tax?,memberId?,invoiceDate?,membershipId?,notes?` | `{invoice}` |

`summary`: `{count,billed,collected,outstanding,unpaid,partial,paid}`.

---

## Payments

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getPayments` | `payments` | `search,method,memberId,from,to,page,pageSize` | `{items,pagination,summary,members}` |
| `getPaymentById` | `payments` | `paymentId` | `{payment,invoice,member}` |
| `createPayment` | `payments` | `invoiceNumber,amount,paymentDate,method/paymentMethod,reference/transactionReference?,receivedBy?,notes?` | `{payment,invoice}` |

Overpayment is rejected. The invoice balance/status and the payment summary are recalculated.

---

## Expenses

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getExpenses` | `expenses` | `search,category,method,from,to,includeDeleted,page,pageSize` | `{items,pagination,summary,categories,methods,byCategory,monthly}` |
| `createExpense` | `expenses` | `date,amount,category,method,description,recordedBy?` | `{expense}` |
| `updateExpense` | `expenses` | `expenseId` + fields | `{expense}` |
| `deleteExpense` | `expenses` | `expenseId` | `{expense}` (soft delete) |

`summary`: `{count,total,thisMonth,cash,digital}`.

---

## Reports

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getReports` | `reports` | `report,from,to` | `{report,title,range,currencySymbol,generatedAt,summary[],columns[],rows[],charts}` |

`report`: `financial` · `members` · `memberships` · `expenses` · `outstanding` · `reminders`.
Exports are generated client-side from `columns` + `rows`.

---

## Settings & database

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getSettings` | any signed-in | — | `{settings,definitions,groups,whatsappConfigured,database,backup}` |
| `updateSettings` | Super Admin | `{settings:{key:value,…}}` | `{settings,updated}` |
| `getBackupStatus` | any signed-in | — | `{backup}` |
| `runBackup` | Super Admin | — | `{backup,status}` |
| `initializeDatabase` | Super Admin | — | `{initialized,warnings,migration,sheets}` |

`definitions[]`: `{key,label,description,group,type,options?,min?,max?,maxLength?,required,system}`.
`database`: `{spreadsheetId,spreadsheetName,schemaVersion,appVersion,spreadsheetUrl}`.

---

## Administrators

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getAdmins` | Super Admin | — | `{items,permissions}` |
| `createAdmin` | Super Admin | `fullName,email,password,role,permissions?,status?` | `{admin,temporaryPassword}` |
| `updateAdmin` | Super Admin | `adminId,fullName?,email?,role?,status?,permissions?,password?` | `{admin}` |

`AdminRecord`: `{adminId,fullName,email,role,status,permissions[],mustChangePassword,lastLoginAt,
lockedUntil,failedAttempts,createdAt}`.

Backend protections: unique email, valid role/status, cannot disable/demote the last active Super
Admin, disabling/password reset revokes sessions.

---

## Audit

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getAuditLogs` | Super Admin | `search,module,actionFilter,result,from,to,page,pageSize` | `{items,pagination,filters}` |

Use `actionFilter` (not `action`, which is the API action name). `filters`: `{modules,actions}`.
`result`: `Success` · `Denied` · `Failed`.

---

## WhatsApp & reminders

| Action | Permission | Body | Returns |
| --- | --- | --- | --- |
| `getReminderCandidates` | `reminders` | `type,search,includeContacted` | `{items,counts,whatsapp}` |
| `sendManualWhatsAppLink` | `reminders` | `memberId,reminderType,invoiceNumber?,message?,requestKey?` | `{logId,waLink,message,phone,status:"Opened",note}` |
| `confirmManualReminder` | `reminders` | `logId` | `{log}` |
| `getReminderLogs` | `reminders` | `search,status,mode,type,from,to,page,pageSize` | `{items,pagination,summary,filters}` |
| `getWhatsAppStatus` | `reminders` | — | `{configured,tokenConfigured,mode,phoneNumberId,apiVersion,templates,requireConsent,retryLimit,dailyLimit,lastRunAt,lastResult,month,instructions}` |
| `updateWhatsAppConfig` | Super Admin | `mode,phoneNumberId,apiVersion,templateExpiry,templatePayment,templateLanguage,requireConsent,dailyLimit,retryLimit,accessToken?,clearToken?` | `{status}` |
| `sendTestWhatsApp` | Super Admin | `phone` | `{sent,messageId,note}` |
| `processScheduledReminders` | Super Admin | `force?` | `{attempted,sent,failed,skipped…}` or `{skipped,reason}` |

Statuses: `Opened, Queued, Sent, Delivered, Read, Failed, Skipped`.
Modes: `Manual, Automatic` (plus `disabled` in settings).

---

## Minimal client example

```ts
const res = await fetch(`${API_URL}`, {
  method: "POST",
  headers: { "Content-Type": "text/plain;charset=utf-8" },
  body: JSON.stringify({ action: "getMembers", sessionToken: token, page: 1, pageSize: 25 }),
});
const payload = await res.json();
if (!payload.success) throw new Error(payload.error.message);
```

Never add `Authorization` headers: Apps Script would trigger a preflight it cannot answer. The session
token belongs in the JSON body.
