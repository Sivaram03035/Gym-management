#!/usr/bin/env node
/**
 * Build apps-script/Code.gs by concatenating module files in load order,
 * then appending the API router (doGet/doPost/action switch).
 *
 * Edit the split .gs files, then run: `npm run build:apps-script`
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(__dirname, "..", "apps-script");

const moduleOrder = [
  "Config.gs",
  "Utils.gs",
  "Database.gs",
  "Migration.gs",
  "Auth.gs",
  "Audit.gs",
  "Settings.gs",
  "Plans.gs",
  "Members.gs",
  "Billing.gs",
  "Memberships.gs",
  "Expenses.gs",
  "Reports.gs",
  "WhatsApp.gs",
  "Backup.gs",
];

const parts = [];

for (const fname of moduleOrder) {
  const p = path.join(dir, fname);
  if (!fs.existsSync(p)) {
    throw new Error(`Missing module file: ${p}`);
  }
  const content = fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
  parts.push(
    `\n// ============================================================\n// File: ${fname}\n// ============================================================\n\n${content.trimEnd()}\n`,
  );
}

const router = `
// ============================================================
// File: Code.gs
// ============================================================

/**
 * Web App entry points and API router.
 */
const NWG_PUBLIC_ACTIONS = {
  authStatus: function (body) { return authStatusInternal_(); },
  bootstrap: function (body) { return bootstrapAdminInternal_(body); },
  login: function (body) { return loginInternal_(body); },
  health: function () { return { status: "ok", name: NWG_APP_NAME, version: NWG_APP_VERSION }; },
};

const NWG_WRITE_ACTIONS = {
  bootstrap: true,
  createMember: true,
  updateMember: true,
  deleteMember: true,
  restoreMember: true,
  createPlan: true,
  updatePlan: true,
  createMembership: true,
  renewMembership: true,
  extendMembership: true,
  cancelMembership: true,
  createInvoice: true,
  createPayment: true,
  createExpense: true,
  updateExpense: true,
  deleteExpense: true,
  updateSettings: true,
  createAdmin: true,
  updateAdmin: true,
  changePassword: true,
  logout: true,
  initializeDatabase: true,
  runBackup: true,
  updateWhatsAppConfig: true,
  sendTestWhatsApp: true,
  processScheduledReminders: true,
  sendManualWhatsAppLink: true,
  confirmManualReminder: true,
};

const NWG_IDEMPOTENT_ACTIONS = {
  createMember: true,
  createMembership: true,
  renewMembership: true,
  extendMembership: true,
  createInvoice: true,
  createPayment: true,
  createExpense: true,
  createAdmin: true,
  sendManualWhatsAppLink: true,
};

const NWG_PASSWORD_CHANGE_EXEMPT = {
  me: true,
  logout: true,
  changePassword: true,
  getSettings: true,
};

function doGet(e) {
  var requestId = newRequestId_();
  try {
    var action = e && e.parameter && e.parameter.action ? String(e.parameter.action) : "health";
    if (action === "authStatus") {
      return jsonOutput_(apiSuccess_(authStatusInternal_(), requestId));
    }
    return jsonOutput_(
      apiSuccess_(
        {
          status: "ok",
          name: NWG_APP_NAME,
          version: NWG_APP_VERSION,
          message: "New Warriors Gym API is running. Send POST requests with a JSON action.",
          serverTime: new Date().toISOString(),
        },
        requestId
      )
    );
  } catch (err) {
    console.error("GET failed: " + (err && err.stack ? err.stack : err));
    return jsonOutput_(apiFailure_(err, requestId));
  }
}

function doPost(e) {
  var requestId = newRequestId_();
  var body = null;
  var action = "";
  var auth = null;
  var lock = null;
  var startedAt = Date.now();
  try {
    body = parseRequest_(e);
    action = requireString_(body.action, "Action", { maxLength: 60 });
    var isWrite = !!NWG_WRITE_ACTIONS[action];
    if (isWrite) {
      lock = LockService.getScriptLock();
      if (!lock.tryLock(25000)) {
        throw nwgError_("BUSY", "The database is busy with another update. Please try again in a moment.");
      }
    }

    var result;
    if (NWG_PUBLIC_ACTIONS[action]) {
      result = NWG_PUBLIC_ACTIONS[action](body);
    } else {
      auth = authenticateRequest_(body);
      if (auth.admin.mustChangePassword && !NWG_PASSWORD_CHANGE_EXEMPT[action]) {
        throw nwgError_("PASSWORD_CHANGE_REQUIRED", "Your account is using a temporary password. Change it before continuing.", { mustChangePassword: true });
      }
      requirePermission_(auth, action);
      result = dispatchAction_(action, auth, body);
    }

    var response = apiSuccess_(result, requestId);
    response.meta.durationMs = Date.now() - startedAt;
    return jsonOutput_(response);
  } catch (err) {
    if (!isNwgError_(err)) {
      console.error("Unhandled API error [" + action + "]: " + (err && err.stack ? err.stack : err));
    }
    var failure = apiFailure_(err, requestId);
    failure.meta.durationMs = Date.now() - startedAt;
    if (isNwgError_(err) && (err.code === "CONFLICT" || err.code === "DUPLICATE") && auth) {
      try {
        logAuditInternal_(auth.admin, action + "_rejected", "API", "", "", err.message, "Denied", { code: err.code });
      } catch (ignore) { /* never mask the real error */ }
    }
    return jsonOutput_(failure);
  } finally {
    if (lock) {
      try { lock.releaseLock(); } catch (ignore) { /* ignore */ }
    }
  }
}

function dispatchAction_(action, auth, body) {
  if (NWG_IDEMPOTENT_ACTIONS[action] && optionalString_(body.requestKey, 120)) {
    return withIdempotency_(action, auth, body, function () {
      return runAction_(action, auth, body);
    });
  }
  return runAction_(action, auth, body);
}

function runAction_(action, auth, body) {
  switch (action) {
    case "me":
      return meInternal_(auth);
    case "logout":
      return logoutInternal_(auth);
    case "changePassword":
      return changePasswordInternal_(auth, body);

    case "getDashboard":
      return getDashboardInternal_(auth, body);
    case "getMembers":
      return getMembersInternal_(auth, body);
    case "getMemberById":
      return getMemberByIdInternal_(auth, body);
    case "createMember":
      return createMemberInternal_(auth, body);
    case "updateMember":
      return updateMemberInternal_(auth, body);
    case "deleteMember":
      return deleteMemberInternal_(auth, body);
    case "restoreMember":
      return restoreMemberInternal_(auth, body);

    case "getPlans":
      return getPlansInternal_(auth, body);
    case "createPlan":
      return createPlanInternal_(auth, body);
    case "updatePlan":
      return updatePlanInternal_(auth, body);

    case "getMemberships":
      return getMembershipsInternal_(auth, body);
    case "getMembershipById":
      return getMembershipByIdInternal_(auth, body);
    case "createMembership":
      return createMembershipInternal_(auth, body, {});
    case "renewMembership":
      return renewMembershipInternal_(auth, body);
    case "extendMembership":
      return extendMembershipInternal_(auth, body);
    case "cancelMembership":
      return cancelMembershipInternal_(auth, body);

    case "getInvoices":
      return getInvoicesInternal_(auth, body);
    case "getInvoiceById":
      return getInvoiceByIdInternal_(auth, body);
    case "createInvoice":
      return createInvoiceInternalPublic_(auth, body);

    case "getPayments":
      return getPaymentsInternal_(auth, body);
    case "getPaymentById":
      return getPaymentByIdInternal_(auth, body);
    case "createPayment":
      return createPaymentInternalPublic_(auth, body);

    case "getExpenses":
      return getExpensesInternal_(auth, body);
    case "createExpense":
      return createExpenseInternal_(auth, body);
    case "updateExpense":
      return updateExpenseInternal_(auth, body);
    case "deleteExpense":
      return deleteExpenseInternal_(auth, body);

    case "getReports":
      return getReportsInternal_(auth, body);

    case "getSettings":
      return getSettingsInternal_(auth);
    case "updateSettings":
      return updateSettingsInternal_(auth, body);
    case "getBackupStatus":
      return { backup: getBackupStatusInternal_() };
    case "runBackup":
      return runBackupInternal_(auth);
    case "initializeDatabase":
      return runInitializationInternal_(auth);

    case "getAdmins":
      return getAdminsInternal_(auth);
    case "createAdmin":
      return createAdminInternal_(auth, body);
    case "updateAdmin":
      return updateAdminInternal_(auth, body);
    case "getAuditLogs":
      return getAuditLogsInternal_(auth, body);

    case "getReminderCandidates":
      return getReminderCandidatesInternal_(auth, body);
    case "sendManualWhatsAppLink":
      return sendManualWhatsAppLinkInternal_(auth, body);
    case "confirmManualReminder":
      return confirmManualReminderInternal_(auth, body);
    case "getReminderLogs":
      return getReminderLogsInternal_(auth, body);
    case "getWhatsAppStatus":
      return getWhatsAppStatusInternal_(auth, body);
    case "updateWhatsAppConfig":
      return updateWhatsAppConfigInternal_(auth, body);
    case "sendTestWhatsApp":
      return sendTestWhatsAppInternal_(auth, body);
    case "processScheduledReminders":
      return processScheduledRemindersInternal_({ force: parseBool_(body.force, false) });

    default:
      throw nwgError_("UNKNOWN_ACTION", "Unknown action: " + action + ".");
  }
}

function withIdempotency_(action, auth, body, fn) {
  var requestKey = optionalString_(body.requestKey, 120);
  var table = readTable_("Request Keys");
  var row = findObjectBy_(table, "Request Key", requestKey);
  if (row) {
    if (String(row["Admin ID"] || "") !== String(auth.admin.adminId || "")) {
      throw nwgError_("CONFLICT", "This request key was used by another administrator.", { field: "requestKey" });
    }
    if (String(row.Action || "") !== action) {
      throw nwgError_("CONFLICT", "This request key was already used for a different action.", { field: "requestKey" });
    }
    var replay = null;
    try {
      replay = JSON.parse(String(row["Response JSON"] || "null"));
    } catch (err) {
      replay = null;
    }
    if (replay !== null) return replay;
  }
  var result = fn();
  try {
    appendObject_("Request Keys", {
      "Request Key": requestKey,
      Action: action,
      "Admin ID": auth.admin.adminId,
      "Created At": new Date(),
      "Response JSON": truncate_(JSON.stringify(result), 45000),
    });
  } catch (err) {
    console.error("Could not store idempotency key: " + err.message);
  }
  return result;
}

function runBackupInternal_(auth) {
  var result = createBackupCopy_("manual");
  logAuditInternal_(auth.admin, "run_backup", "Settings", "", "", result, "Success", {});
  return { backup: result, status: getBackupStatusInternal_() };
}

function runInitializationInternal_(auth) {
  var result = initializeDatabaseInternal_({});
  logAuditInternal_(auth.admin, "initialize_database", "Settings", "", "", { warnings: result.warnings, migrated: result.sheetsMigrated }, "Success", {});
  return result;
}

function pruneRequestKeys_() {
  try {
    var table = readTable_("Request Keys");
    if (table.objects.length < 200) return { removed: 0 };
    var cutoff = Date.now() - 7 * 86400000;
    var rows = [];
    for (var i = 0; i < table.objects.length; i++) {
      var created = table.objects[i]["Created At"];
      var time = created instanceof Date ? created.getTime() : new Date(created).getTime();
      if (time && time < cutoff) rows.push(table.objects[i].__row);
    }
    rows.sort(function (a, b) { return b - a; });
    for (var r = 0; r < rows.length; r++) table.sheet.deleteRow(rows[r]);
    return { removed: rows.length };
  } catch (err) {
    return { removed: 0, error: err.message };
  }
}
`;

parts.push(router);

const outPath = path.join(dir, "Code.gs");
fs.writeFileSync(outPath, parts.join("\n") + "\n", "utf8");
console.log(`Built ${outPath} (${fs.statSync(outPath).size} bytes)`);
