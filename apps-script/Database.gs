/**
 * Database layer: spreadsheet access, canonical sheets, table IO, settings,
 * ID generation, dashboard generation and scheduled triggers.
 */

function getDb_() {
  var spreadsheetId = getScriptProp_("SPREADSHEET_ID");
  var ss = null;
  if (spreadsheetId) {
    try {
      ss = SpreadsheetApp.openById(spreadsheetId);
    } catch (err) {
      throw nwgError_(
        "CONFIG_ERROR",
        "Could not open the configured spreadsheet. Check the SPREADSHEET_ID script property and sharing permissions."
      );
    }
  } else {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }
  if (!ss) {
    throw nwgError_(
      "CONFIG_ERROR",
      "No spreadsheet is connected. Bind this script to the gym spreadsheet or set the SPREADSHEET_ID script property."
    );
  }
  return ss;
}

function getSheet_(name) {
  var sheet = getDb_().getSheetByName(name);
  if (!sheet) throw nwgError_("CONFIG_ERROR", 'The database sheet "' + name + '" is missing. Run database initialization.');
  return sheet;
}

function sheetExists_(name) {
  try {
    return !!getDb_().getSheetByName(name);
  } catch (err) {
    return false;
  }
}

function ensureSheetExists_(name) {
  var ss = getDb_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function normalizeHeader_(value) {
  return String(value === null || value === undefined ? "" : value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function isBlankValue_(value) {
  return value === null || value === undefined || String(value).trim() === "";
}

function sheetHeaderMap_(sheet) {
  var lastCol = Math.max(1, sheet.getLastColumn());
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var map = {};
  for (var i = 0; i < headers.length; i++) {
    var h = String(headers[i] === null || headers[i] === undefined ? "" : headers[i]).trim();
    if (!h) continue;
    var key = normalizeHeader_(h);
    if (!map[key]) map[key] = { index: i, header: h };
  }
  return { headers: headers.map(function (h) { return String(h === null || h === undefined ? "" : h).trim(); }), map: map };
}

function columnIndex_(sheet, header) {
  var info = sheetHeaderMap_(sheet);
  var hit = info.map[normalizeHeader_(header)];
  return hit ? hit.index : -1;
}

function columnLetter_(index) {
  var n = index + 1;
  var letters = "";
  while (n > 0) {
    var rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function columnLetterFor_(headers, header) {
  for (var i = 0; i < headers.length; i++) {
    if (normalizeHeader_(headers[i]) === normalizeHeader_(header)) return columnLetter_(i);
  }
  return null;
}

/**
 * Reads an entire table into objects. Header row is always row 1 after
 * normalisation. Row numbers are exposed as non-enumerable `__row`.
 */
function readTable_(name) {
  var sheet = getSheet_(name);
  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(1, sheet.getLastColumn());
  var headerInfo = sheetHeaderMap_(sheet);
  var headers = headerInfo.headers;
  var objects = [];
  if (lastRow < 2) {
    return { sheet: sheet, headers: headers, objects: objects, lastRow: lastRow };
  }
  var values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  for (var r = 0; r < values.length; r++) {
    var row = values[r];
    var any = false;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var h = headers[c];
      if (!h) continue;
      var val = row[c];
      if (!isBlankValue_(val)) any = true;
      obj[h] = val;
    }
    if (!any) continue;
    Object.defineProperty(obj, "__row", { value: r + 2, enumerable: false, writable: true, configurable: true });
    objects.push(obj);
  }
  return { sheet: sheet, headers: headers, objects: objects, lastRow: lastRow };
}

function writeRowValues_(sheet, rowNumber, headers, object, extraHeaders) {
  var allHeaders = headers.concat(extraHeaders || []);
  var values = [];
  for (var i = 0; i < allHeaders.length; i++) {
    if (!allHeaders[i]) {
      values.push("");
      continue;
    }
    values.push(safeForSheet_(object[allHeaders[i]]));
  }
  sheet.getRange(rowNumber, 1, 1, Math.max(1, allHeaders.length)).setValues([values]);
}

function appendObject_(name, object) {
  var sheet = getSheet_(name);
  var info = sheetHeaderMap_(sheet);
  var values = [];
  for (var i = 0; i < info.headers.length; i++) {
    if (!info.headers[i]) {
      values.push("");
      continue;
    }
    values.push(safeForSheet_(object[info.headers[i]]));
  }
  sheet.appendRow(values);
  return sheet.getLastRow();
}

function updateObject_(_name, object) {
  var sheet = getSheet_(_name);
  var rowNumber = object.__row;
  if (!rowNumber) throw nwgError_("INTERNAL_ERROR", "Cannot update a record without a row number.");
  var info = sheetHeaderMap_(sheet);
  var values = [];
  for (var i = 0; i < info.headers.length; i++) {
    if (!info.headers[i]) {
      values.push("");
      continue;
    }
    values.push(safeForSheet_(object[info.headers[i]]));
  }
  sheet.getRange(rowNumber, 1, 1, Math.max(1, info.headers.length)).setValues([values]);
  return rowNumber;
}

function findObjectBy_(table, header, value) {
  var wanted = String(value).toLowerCase();
  for (var i = 0; i < table.objects.length; i++) {
    if (String(table.objects[i][header] === null || table.objects[i][header] === undefined ? "" : table.objects[i][header]).toLowerCase() === wanted) {
      return table.objects[i];
    }
  }
  return null;
}

function findObjectsBy_(table, header, value) {
  var wanted = String(value).toLowerCase();
  var out = [];
  for (var i = 0; i < table.objects.length; i++) {
    if (String(table.objects[i][header] === null || table.objects[i][header] === undefined ? "" : table.objects[i][header]).toLowerCase() === wanted) {
      out.push(table.objects[i]);
    }
  }
  return out;
}

function getHeaderColumnIndex_(headers, header) {
  for (var i = 0; i < headers.length; i++) {
    if (normalizeHeader_(headers[i]) === normalizeHeader_(header)) return i;
  }
  return -1;
}

/** Generates the next business ID, scanning only the relevant column. */
function nextBusinessId_(sheetName, header, prefix, width) {
  var sheet = getSheet_(sheetName);
  var info = sheetHeaderMap_(sheet);
  var hit = info.map[normalizeHeader_(header)];
  var max = 0;
  if (hit && sheet.getLastRow() > 1) {
    var values = sheet.getRange(2, hit.index + 1, sheet.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < values.length; i++) {
      var s = String(values[i][0] === null || values[i][0] === undefined ? "" : values[i][0]);
      var m = s.match(/(\d+)\s*$/);
      if (m) {
        var n = Number(m[1]);
        if (isFinite(n) && n > max) max = n;
      }
    }
  }
  var next = max + 1;
  var padded = String(next);
  while (padded.length < (width || 4)) padded = "0" + padded;
  return String(prefix).replace(/-+$/, "") + "-" + padded;
}

function generateInvoiceNumber_(settings, invoiceDate) {
  var year = (invoiceDate instanceof Date ? invoiceDate : parseDateOnly_(invoiceDate) || todayDate_()).getFullYear();
  var prefix = (settings.invoice_prefix || "INV").replace(/[^A-Za-z0-9_-]/g, "");
  return nextBusinessId_("Invoices", "Invoice Number", prefix + "-" + year, 4);
}

function generateMemberId_(settings) {
  return nextBusinessId_("Members", "Member ID", (settings.member_id_prefix || "NWG").replace(/[^A-Za-z0-9_-]/g, ""), 4);
}

function generateMembershipId_() {
  return nextBusinessId_("Memberships", "Membership ID", "MS", 4);
}

function generatePaymentId_() {
  return nextBusinessId_("Payments", "Payment ID", "PAY", 4);
}

function generateExpenseId_() {
  return nextBusinessId_("Expenses", "Expense ID", "EXP", 4);
}

function generateAdminId_() {
  return nextBusinessId_("Admins", "Admin ID", "ADM", 4);
}

function settingValue_(settings, key, fallback) {
  if (!settings) return fallback;
  if (Object.prototype.hasOwnProperty.call(settings, key) && settings[key] !== "" && settings[key] !== null && settings[key] !== undefined) {
    return settings[key];
  }
  for (var i = 0; i < NWG_SETTING_DEFS.length; i++) {
    if (NWG_SETTING_DEFS[i].key === key) return NWG_SETTING_DEFS[i].value;
  }
  return fallback;
}

function settingBool_(settings, key, fallback) {
  return parseBool_(settingValue_(settings, key, fallback ? "true" : "false"), fallback);
}

function settingInt_(settings, key, fallback) {
  var n = Number(settingValue_(settings, key, fallback));
  return isFinite(n) ? n : fallback;
}

function settingNumber_(settings, key, fallback) {
  var n = Number(settingValue_(settings, key, fallback));
  return isFinite(n) ? n : fallback;
}

function readSettings_() {
  var table = readTable_("Settings");
  var out = {};
  var labels = {};
  for (var i = 0; i < table.objects.length; i++) {
    var row = table.objects[i];
    var key = String(row.Key === null || row.Key === undefined ? "" : row.Key).trim();
    if (!key) continue;
    out[key] = row.Value === null || row.Value === undefined ? "" : String(row.Value);
    labels[key] = row.Label || "";
  }
  for (var d = 0; d < NWG_SETTING_DEFS.length; d++) {
    var def = NWG_SETTING_DEFS[d];
    if (!Object.prototype.hasOwnProperty.call(out, def.key)) out[def.key] = String(def.value);
  }
  return { values: out, labels: labels, table: table };
}

function seedDefaultSettings_() {
  var table = readTable_("Settings");
  var existing = {};
  for (var i = 0; i < table.objects.length; i++) {
    existing[String(table.objects[i].Key || "").trim()] = true;
  }
  var now = new Date();
  for (var d = 0; d < NWG_SETTING_DEFS.length; d++) {
    var def = NWG_SETTING_DEFS[d];
    if (existing[def.key]) continue;
    appendObject_("Settings", {
      Key: def.key,
      Value: String(def.value),
      Label: def.label,
      Description: def.description || "",
      "Updated At": now,
      "Updated By": "system",
    });
  }
}

function updateSettingValue_(key, value, adminName) {
  var table = readTable_("Settings");
  var row = findObjectBy_(table, "Key", key);
  var def = null;
  for (var i = 0; i < NWG_SETTING_DEFS.length; i++) {
    if (NWG_SETTING_DEFS[i].key === key) { def = NWG_SETTING_DEFS[i]; break; }
  }
  if (!row) {
    appendObject_("Settings", {
      Key: key,
      Value: String(value === null || value === undefined ? "" : value),
      Label: def ? def.label : key,
      Description: def ? (def.description || "") : "",
      "Updated At": new Date(),
      "Updated By": adminName || "system",
    });
    return;
  }
  row.Value = String(value === null || value === undefined ? "" : value);
  row.Label = row.Label || (def ? def.label : key);
  row["Updated At"] = new Date();
  row["Updated By"] = adminName || "system";
  updateObject_("Settings", row);
}

function getMetaValue_(key, fallback) {
  try {
    var table = readTable_(NWG_META_SHEET);
    var row = findObjectBy_(table, "Key", key);
    return row ? row.Value : fallback;
  } catch (err) {
    return fallback;
  }
}

function setMetaValue_(key, value) {
  try {
    var table = readTable_(NWG_META_SHEET);
    var row = findObjectBy_(table, "Key", key);
    if (row) {
      row.Value = String(value);
      updateObject_(NWG_META_SHEET, row);
    } else {
      appendObject_(NWG_META_SHEET, { Key: key, Value: String(value) });
    }
  } catch (err) {
    // Meta data must never break a business operation.
  }
}

function recordMigrationIssue_(sheetName, rowNumber, reason, rawData) {
  try {
    var sheet = ensureSheetExists_("_Migration Issues");
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, NWG_SCHEMAS["_Migration Issues"].length).setValues([NWG_SCHEMAS["_Migration Issues"]]);
    }
    appendObject_("_Migration Issues", {
      Sheet: sheetName,
      Row: rowNumber || "",
      Reason: reason,
      "Raw Data": safeJson_(rawData, 4000),
    });
  } catch (err) {
    // Best-effort only.
  }
}

function isDatabaseInitialized_() {
  try {
    var ss = getDb_();
    var required = ["Members", "Plans", "Memberships", "Invoices", "Payments", "Expenses", "Settings", "Admins"];
    for (var i = 0; i < required.length; i++) {
      if (!ss.getSheetByName(required[i])) return false;
    }
    return true;
  } catch (err) {
    return false;
  }
}

function countAdmins_() {
  try {
    return readTable_("Admins").objects.length;
  } catch (err) {
    return 0;
  }
}

function ensureDatabaseReady_() {
  if (!isDatabaseInitialized_()) {
    throw nwgError_(
      "CONFIG_ERROR",
      "The gym database is not initialized yet. Complete first-time setup or run initializeDatabase from the Apps Script editor."
    );
  }
}

function initializeDatabaseInternal_(options) {
  options = options || {};
  var ss = getDb_();
  var warnings = [];
  var created = [];
  var migrated = [];
  var now = new Date();
  var hadMigration = false;

  // Determine whether any existing sheet needs structural migration before
  // mutating anything. A full Drive backup is attempted first.
  var schemaNames = Object.keys(NWG_SCHEMAS);
  for (var i = 0; i < schemaNames.length; i++) {
    var n = schemaNames[i];
    if (n === "Dashboard" || n === "Guide" || n === "_Migration Issues" || n === "_Meta") continue;
    var existing = ss.getSheetByName(n);
    if (existing) {
      var state = inspectSheetState_(n, existing);
      if (state.needsMigration) { hadMigration = true; break; }
    }
  }
  var backup = null;
  if (hadMigration) {
    try {
      backup = createBackupCopy_("pre-migration");
    } catch (err) {
      warnings.push("Pre-migration backup could not be created: " + err.message + ". Data is still preserved by the migration routine.");
    }
  }

  // Core sheets, in an order that supports cross-sheet reconciliation.
  var ordered = ["Settings", "Members", "Plans", "Payments", "Memberships", "Invoices", "Expenses", "Reminder Log"];
  for (var o = 0; o < ordered.length; o++) {
    var result = ensureCanonicalSheet_(ordered[o], { preserve: true });
    if (result.created) created.push(ordered[o]);
    if (result.migrated) migrated.push(ordered[o]);
    if (result.warning) warnings.push(result.warning);
  }

  // Supporting sheets.
  var supporting = ["Admins", "Sessions", "Audit Log", "Request Keys", "_Meta", "_Migration Issues"];
  for (var s = 0; s < supporting.length; s++) {
    var support = ensureCanonicalSheet_(supporting[s], { preserve: true });
    if (support.created) created.push(supporting[s]);
    if (support.migrated) migrated.push(supporting[s]);
  }

  seedDefaultSettings_();
  seedDefaultPlans_();

  // Derive/repair calculated values after migration and seeding.
  var reconcile = reconcileDatabase_();

  // Dashboard and human-facing guide.
  ensureDashboardSheet_();
  ensureGuideSheet_();

  setMetaValue_("schema_version", NWG_SCHEMA_VERSION);
  setMetaValue_("last_initialized_at", now.toISOString());
  setMetaValue_("app_version", NWG_APP_VERSION);

  var triggerResult = ensureAppTriggers_();
  if (triggerResult.warning) warnings.push(triggerResult.warning);

  return {
    initialized: true,
    spreadsheetName: ss.getName(),
    spreadsheetId: ss.getId(),
    sheetsCreated: created,
    sheetsMigrated: migrated,
    warnings: warnings,
    backup: backup,
    reconcile: reconcile,
    triggers: triggerResult,
    adminCount: countAdmins_(),
    needsBootstrap: countAdmins_() === 0,
    timestamp: now.toISOString(),
  };
}

function seedDefaultPlans_() {
  var table = readTable_("Plans");
  var existing = {};
  for (var i = 0; i < table.objects.length; i++) {
    var name = String(table.objects[i]["Plan Name"] || "").trim().toLowerCase();
    if (name) existing[name] = true;
  }
  var now = new Date();
  for (var p = 0; p < NWG_DEFAULT_PLANS.length; p++) {
    var plan = NWG_DEFAULT_PLANS[p];
    if (existing[plan.name.toLowerCase()]) continue;
    appendObject_("Plans", {
      ID: generateTechId_("plan"),
      "Plan Name": plan.name,
      "Duration (Days)": plan.days,
      Price: plan.price,
      Active: "Yes",
      Description: plan.description,
      "Created At": now,
      "Updated At": now,
    });
  }
}

function ensureAppTriggers_() {
  var warnings = [];
  var created = [];
  try {
    var existing = ScriptApp.getProjectTriggers();
    var handlers = {};
    for (var i = 0; i < existing.length; i++) handlers[existing[i].getHandlerFunction()] = true;

    if (!handlers.processScheduledReminders) {
      ScriptApp.newTrigger("processScheduledReminders").timeBased().everyHours(1).create();
      created.push("processScheduledReminders (hourly)");
    }
    if (!handlers.runDailyMaintenance) {
      ScriptApp.newTrigger("runDailyMaintenance").timeBased().atHour(2).everyDays(1).create();
      created.push("runDailyMaintenance (daily 02:00)");
    }
  } catch (err) {
    warnings.push(
      "Scheduled triggers could not be created automatically (" +
        err.message +
        "). Create them manually in the Apps Script Triggers panel: processScheduledReminders hourly and runDailyMaintenance daily."
    );
  }
  return { created: created, warning: warnings.length ? warnings.join(" ") : "" };
}

function reconcileDatabase_() {
  var changed = { invoices: 0, payments: 0, memberships: 0, members: 0 };
  var now = new Date();
  var settingsBundle = readSettings_();
  var settings = settingsBundle.values;
  var countryCode = settings.whatsapp_country_code || "91";

  // Payments -> ensure member ID from invoice.
  var paymentsTable = readTable_("Payments");
  var invoicesTable = readTable_("Invoices");
  var invoiceByNumber = {};
  for (var i = 0; i < invoicesTable.objects.length; i++) {
    var inv = invoicesTable.objects[i];
    var invNo = String(inv["Invoice Number"] || "").trim();
    if (invNo) invoiceByNumber[invNo.toLowerCase()] = inv;
  }

  for (var p = 0; p < paymentsTable.objects.length; p++) {
    var pay = paymentsTable.objects[p];
    var changedPay = false;
    var invoiceNumber = String(pay["Invoice Number"] || "").trim();
    var linkedInvoice = invoiceNumber ? invoiceByNumber[invoiceNumber.toLowerCase()] : null;
    if (!pay["Member ID"] && linkedInvoice && linkedInvoice["Member ID"]) {
      pay["Member ID"] = linkedInvoice["Member ID"];
      changedPay = true;
    }
    if (!pay.Amount && pay.Amount !== 0) {
      pay.Amount = 0;
      changedPay = true;
    }
    if (!pay["Created At"]) {
      pay["Created At"] = now;
      changedPay = true;
    }
    if (!pay.ID) {
      pay.ID = generateTechId_("pay");
      changedPay = true;
    }
    if (changedPay) {
      updateObject_("Payments", pay);
      changed.payments++;
    }
  }

  // Recompute invoices from payments.
  var paymentsTable2 = readTable_("Payments");
  var paidByInvoice = {};
  for (var p2 = 0; p2 < paymentsTable2.objects.length; p2++) {
    var key = String(paymentsTable2.objects[p2]["Invoice Number"] || "").trim().toLowerCase();
    if (!key) continue;
    paidByInvoice[key] = (paidByInvoice[key] || 0) + safeNumber_(paymentsTable2.objects[p2].Amount);
  }
  var invoicesTable2 = readTable_("Invoices");
  for (var invI = 0; invI < invoicesTable2.objects.length; invI++) {
    var invoice = invoicesTable2.objects[invI];
    var invKey = String(invoice["Invoice Number"] || "").trim().toLowerCase();
    var subtotal = round2_(safeNumber_(invoice.Subtotal));
    var discount = round2_(safeNumber_(invoice.Discount));
    var tax = round2_(safeNumber_(invoice.Tax));
    var total = round2_(subtotal - discount + tax);
    var paid = round2_(paidByInvoice[invKey] || 0);
    var balance = round2_(Math.max(0, total - paid));
    var status = balance <= 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";
    var changedInv = false;
    if (round2_(safeNumber_(invoice.Total)) !== total) { invoice.Total = total; changedInv = true; }
    if (round2_(safeNumber_(invoice["Paid Amount"])) !== paid) { invoice["Paid Amount"] = paid; changedInv = true; }
    if (round2_(safeNumber_(invoice.Balance)) !== balance) { invoice.Balance = balance; changedInv = true; }
    if (String(invoice["Payment Status"] || "") !== status) { invoice["Payment Status"] = status; changedInv = true; }
    if (!invoice["Created At"]) { invoice["Created At"] = now; changedInv = true; }
    if (!invoice.ID) { invoice.ID = generateTechId_("inv"); changedInv = true; }
    if (changedInv) {
      updateObject_("Invoices", invoice);
      changed.invoices++;
    }
  }

  // Membership derived fields and member summary.
  var membershipsTable = readTable_("Memberships");
  var membershipsByMember = {};
  for (var mI = 0; mI < membershipsTable.objects.length; mI++) {
    var ms = membershipsTable.objects[mI];
    var changedMs = false;
    var start = dateValue_(ms["Start Date"]);
    var end = dateValue_(ms["End Date"]);
    if (start && end && !Number(ms["Duration (Days)"])) {
      ms["Duration (Days)"] = diffDays_(end, start) + 1;
      changedMs = true;
    }
    if (!Number(ms["Duration (Days)"])) {
      ms["Duration (Days)"] = 1;
      changedMs = true;
    }
    var net = round2_(safeNumber_(ms["Plan Price"]) - safeNumber_(ms.Discount));
    if (round2_(safeNumber_(ms["Net Amount"])) !== net) {
      ms["Net Amount"] = net;
      changedMs = true;
    }
    if (!ms.Type) {
      ms.Type = ms["Previous Membership ID"] ? "Renewal" : "New";
      changedMs = true;
    }
    if (!ms.ID) {
      ms.ID = generateTechId_("ms");
      changedMs = true;
    }
    if (!ms["Created At"]) {
      ms["Created At"] = now;
      changedMs = true;
    }
    var derivedMsStatus = deriveMembershipStatus_(ms);
    if (String(ms.Status || "") !== derivedMsStatus) {
      ms.Status = derivedMsStatus;
      changedMs = true;
    }
    if (changedMs) {
      updateObject_("Memberships", ms);
      changed.memberships++;
    }
    var memberId = String(ms["Member ID"] || "").trim();
    if (memberId) {
      if (!membershipsByMember[memberId]) membershipsByMember[memberId] = [];
      membershipsByMember[memberId].push(ms);
    }
  }

  // Member summary fields + status. Legacy members without membership records
  // retain their imported plan/expiry as a fallback.
  var membersTable = readTable_("Members");
  for (var memI = 0; memI < membersTable.objects.length; memI++) {
    var member = membersTable.objects[memI];
    var changedMem = false;
    if (!member.ID) { member.ID = generateTechId_("mem"); changedMem = true; }
    if (!member["Created At"]) { member["Created At"] = now; changedMem = true; }
    if (!member["Updated At"]) { member["Updated At"] = now; changedMem = true; }
    if (!member["Joining Date"]) { member["Joining Date"] = now; changedMem = true; }
    if (!member.Phone && member["WhatsApp Number"]) {
      member.Phone = normalizeLocalPhone_(member["WhatsApp Number"], countryCode);
      changedMem = true;
    }
    if (member.Phone) {
      var local = normalizeLocalPhone_(member.Phone, countryCode);
      if (String(member.Phone) !== local) { member.Phone = local; changedMem = true; }
    }
    if (!member["WhatsApp Number"] && member.Phone) {
      member["WhatsApp Number"] = normalizePhone_(member.Phone, countryCode);
      changedMem = true;
    }
    if (!member["WhatsApp Consent"]) { member["WhatsApp Consent"] = "No"; changedMem = true; }
    var list = membershipsByMember[String(member["Member ID"] || "").trim()] || [];
    if (list.length) {
      var summary = summarizeMemberMemberships_(list);
      if (member["Current Plan"] !== summary.currentPlan) { member["Current Plan"] = summary.currentPlan; changedMem = true; }
      if (dateValueIso_(member["Membership Start"]) !== summary.startIso) { member["Membership Start"] = summary.startDate; changedMem = true; }
      if (dateValueIso_(member["Expiry Date"]) !== summary.expiryIso) { member["Expiry Date"] = summary.expiryDate; changedMem = true; }
      if (String(member.Status || "") !== summary.status) { member.Status = summary.status; changedMem = true; }
    } else if (!member.Status) {
      member.Status = member["Expiry Date"] ? (compareIsoDates_(member["Expiry Date"], todayIso_()) < 0 ? "Expired" : "Active") : "Inactive";
      changedMem = true;
    }
    if (member["Deleted At"] && String(member.Status) !== "Deleted") {
      member.Status = "Deleted";
      changedMem = true;
    }
    if (changedMem) {
      updateObject_("Members", member);
      changed.members++;
    }
  }

  return changed;
}

function summarizeMemberMemberships_(memberships) {
  var live = [];
  for (var i = 0; i < memberships.length; i++) {
    if (String(memberships[i].Status || "").toLowerCase() !== "cancelled") live.push(memberships[i]);
  }
  if (!live.length) {
    return { currentPlan: "", startDate: null, startIso: "", expiryDate: null, expiryIso: "", status: "Cancelled" };
  }
  live.sort(function (a, b) {
    return compareIsoDates_(b["End Date"], a["End Date"]);
  });
  var latest = live[0];
  var today = todayIso_();
  var active = null;
  for (var j = 0; j < live.length; j++) {
    var s = dateValueIso_(live[j]["Start Date"]);
    var e = dateValueIso_(live[j]["End Date"]);
    if (s && e && s <= today && e >= today) {
      if (!active || e > dateValueIso_(active["End Date"])) active = live[j];
    }
  }
  var expiry = latest["End Date"];
  var status;
  if (active) status = "Active";
  else if (compareIsoDates_(expiry, today) < 0) status = "Expired";
  else if (compareIsoDates_(latest["Start Date"], today) > 0) status = "Inactive";
  else status = "Active";
  return {
    currentPlan: latest.Plan || "",
    startDate: dateValue_(latest["Start Date"]),
    startIso: dateValueIso_(latest["Start Date"]),
    expiryDate: dateValue_(expiry),
    expiryIso: dateValueIso_(expiry),
    status: status,
  };
}

function deriveMembershipStatus_(membership) {
  if (String(membership.Status || "").toLowerCase() === "cancelled" || membership["Cancelled At"]) return "Cancelled";
  var end = dateValueIso_(membership["End Date"]);
  if (!end) return "Inactive";
  return end < todayIso_() ? "Expired" : "Active";
}

function refreshMemberStatusesInternal_() {
  var members = readTable_("Members");
  var memberships = readTable_("Memberships");
  var byMember = {};
  for (var i = 0; i < memberships.objects.length; i++) {
    var mid = String(memberships.objects[i]["Member ID"] || "").trim();
    if (!mid) continue;
    if (!byMember[mid]) byMember[mid] = [];
    byMember[mid].push(memberships.objects[i]);
  }
  var updated = 0;
  for (var m = 0; m < members.objects.length; m++) {
    var member = members.objects[m];
    if (member["Deleted At"]) continue;
    var list = byMember[String(member["Member ID"] || "").trim()] || [];
    var summary = summarizeMemberMemberships_(list);
    var nextStatus = list.length
      ? summary.status
      : member["Expiry Date"]
        ? (compareIsoDates_(member["Expiry Date"], todayIso_()) < 0 ? "Expired" : "Active")
        : "Inactive";
    var changes = [];
    if (String(member.Status || "") !== nextStatus) {
      member.Status = nextStatus;
      changes.push("status");
    }
    if (list.length) {
      if (member["Current Plan"] !== summary.currentPlan) { member["Current Plan"] = summary.currentPlan; changes.push("plan"); }
      if (dateValueIso_(member["Expiry Date"]) !== summary.expiryIso) { member["Expiry Date"] = summary.expiryDate; changes.push("expiry"); }
      if (dateValueIso_(member["Membership Start"]) !== summary.startIso) { member["Membership Start"] = summary.startDate; changes.push("start"); }
    }
    if (changes.length) {
      member["Updated At"] = new Date();
      updateObject_("Members", member);
      updated++;
    }
  }
  return { updated: updated };
}

function ensureDashboardSheet_() {
  var ss = getDb_();
  var sheet = ss.getSheetByName("Dashboard");
  if (!sheet) sheet = ss.insertSheet("Dashboard");
  // Preserve legacy instructions from the original Excel dashboard.
  try {
    if (sheet.getLastRow() > 0) {
      var existing = sheet.getRange(1, 1, Math.min(sheet.getLastRow(), 30), Math.max(1, sheet.getLastColumn())).getValues();
      if (String(existing[0] && existing[0][0] || "").trim() !== "Metric") {
        var legacyLines = [];
        for (var li = 0; li < existing.length; li++) {
          var parts = [];
          for (var lc = 0; lc < existing[li].length; lc++) {
            if (!isBlankValue_(existing[li][lc])) parts.push(String(existing[li][lc]).trim());
          }
          if (parts.length) legacyLines.push(parts.join(" | "));
        }
        if (legacyLines.length) appendLegacyGuidance_("Dashboard", legacyLines);
      }
    }
  } catch (err) { /* best effort */ }
  sheet.clearContents();
  try { sheet.clearFormats(); } catch (err) { /* ignore */ }

  var memberHeaders = sheetExists_("Members") ? sheetHeaderMap_(getSheet_("Members")).headers : NWG_SCHEMAS.Members;
  var paymentHeaders = sheetExists_("Payments") ? sheetHeaderMap_(getSheet_("Payments")).headers : NWG_SCHEMAS.Payments;
  var invoiceHeaders = sheetExists_("Invoices") ? sheetHeaderMap_(getSheet_("Invoices")).headers : NWG_SCHEMAS.Invoices;
  var expenseHeaders = sheetExists_("Expenses") ? sheetHeaderMap_(getSheet_("Expenses")).headers : NWG_SCHEMAS.Expenses;
  var planHeaders = sheetExists_("Plans") ? sheetHeaderMap_(getSheet_("Plans")).headers : NWG_SCHEMAS.Plans;

  function col(headers, name) { return columnLetterFor_(headers, name) || "A"; }
  var mJoin = col(memberHeaders, "Joining Date");
  var mExpiry = col(memberHeaders, "Expiry Date");
  var mStatus = col(memberHeaders, "Status");
  var mId = col(memberHeaders, "Member ID");
  var mDeleted = col(memberHeaders, "Deleted At");
  var pDate = col(paymentHeaders, "Payment Date");
  var pAmount = col(paymentHeaders, "Amount");
  var iBalance = col(invoiceHeaders, "Balance");
  var eDate = col(expenseHeaders, "Expense Date");
  var eAmount = col(expenseHeaders, "Amount");
  var planPrice = col(planHeaders, "Price");
  var planActive = col(planHeaders, "Active");

  var settings = readSettings_().values;
  var expiringDays = settingInt_(settings, "dashboard_expiring_days", 5);
  var rows = [];
  rows.push([NWG_APP_NAME.toUpperCase(), "", "Live business metrics — calculated from records, never typed in."]);
  rows.push(["Membership, billing and reminder database", "", "Timezone: " + settingValue_(settings, "timezone", "Asia/Kolkata")]);
  rows.push(["", "", ""]);
  rows.push(["Metric", "Value", "Formula source"]);
  rows.push(["Total Members", formulaCell_('=COUNTA(Members!' + mId + '2:' + mId + ')-COUNTIF(Members!' + mDeleted + '2:' + mDeleted + ',"<>")'), "Members"]);
  rows.push(["Active Members", formulaCell_('=COUNTIF(Members!' + mStatus + '2:' + mStatus + ',"Active")'), "Members"]);
  rows.push(["Expired Members", formulaCell_('=COUNTIF(Members!' + mStatus + '2:' + mStatus + ',"Expired")'), "Members"]);
  rows.push(["Expiring Soon", formulaCell_('=COUNTIFS(Members!' + mExpiry + '2:' + mExpiry + ',">="&TODAY(),Members!' + mExpiry + '2:' + mExpiry + ',"<="&TODAY()+' + expiringDays + ',Members!' + mStatus + '2:' + mStatus + ',"Active")'), "Within " + expiringDays + " days"]);
  rows.push(["New This Month", formulaCell_('=COUNTIFS(Members!' + mJoin + '2:' + mJoin + ',">="&EOMONTH(TODAY(),-1)+1,Members!' + mJoin + '2:' + mJoin + ',"<="&EOMONTH(TODAY(),0))'), "Joining date"]);
  rows.push(["Total Collections", formulaCell_('=SUM(Payments!' + pAmount + '2:' + pAmount + ')'), "Cash received (all time)"]);
  rows.push(["Collections This Month", formulaCell_('=SUMIFS(Payments!' + pAmount + '2:' + pAmount + ',Payments!' + pDate + '2:' + pDate + ',">="&EOMONTH(TODAY(),-1)+1,Payments!' + pDate + '2:' + pDate + ',"<="&EOMONTH(TODAY(),0))'), "Cash received this month"]);
  rows.push(["Outstanding Payments", formulaCell_('=SUM(Invoices!' + iBalance + '2:' + iBalance + ')'), "Invoice balances"]);
  rows.push(["Total Expenses", formulaCell_('=SUM(Expenses!' + eAmount + '2:' + eAmount + ')'), "Expenses"]);
  rows.push(["Expenses This Month", formulaCell_('=SUMIFS(Expenses!' + eAmount + '2:' + eAmount + ',Expenses!' + eDate + '2:' + eDate + ',">="&EOMONTH(TODAY(),-1)+1,Expenses!' + eDate + '2:' + eDate + ',"<="&EOMONTH(TODAY(),0))'), "Expenses"]);
  rows.push(["Net Income This Month", formulaCell_('=B11-B14'), "Collections − expenses (cash basis)"]);
  rows.push(["Plans Needing A Price", formulaCell_('=COUNTIFS(Plans!' + planPrice + '2:' + planPrice + ',0,Plans!' + planActive + '2:' + planActive + ',"Yes")'), "Set prices in Plans"]);
  rows.push(["", "", ""]);
  rows.push(["HOW THIS DATABASE WORKS", "", ""]);
  rows.push(["Members", "", "One row per person. Member IDs, statuses, invoice balances and dashboard metrics are maintained by the application and formulas."]);
  rows.push(["Memberships", "", "Every new membership, renewal and extension is a new row. Previous periods are never overwritten."]);
  rows.push(["Invoices & Payments", "", "Invoices show what was billed. Payments show cash actually collected. Balances update when payments are recorded."]);
  rows.push(["WhatsApp", "", "Manual reminders use click-to-chat and are logged as Opened until confirmed. Automatic reminders require Meta Cloud API configuration and customer consent."]);
  rows.push(["Backups", "", "Use Settings → Data & Backup in the app, or create a daily Drive backup trigger."]);

  var maxCols = 3;
  var range = sheet.getRange(1, 1, rows.length, maxCols);
  range.setValues(rows.map(function (r) {
    return r.map(function (v) {
      if (v && typeof v === "object" && v.__formula) return v.__formula;
      return v;
    });
  }));

  try {
    sheet.getRange(1, 1, 1, maxCols).merge();
    sheet.getRange(1, 1).setFontSize(16).setFontWeight("bold").setFontColor("#C8F751");
    sheet.getRange(2, 1, 1, maxCols).merge();
    sheet.getRange(2, 1).setFontColor("#8FA396");
    sheet.getRange(4, 1, 1, 3).setFontWeight("bold").setBackground("#16301F").setFontColor("#E9F5EC");
    sheet.getRange(5, 1, 11, 3).setBorder(true, true, true, true, true, true, "#23342A", SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(5, 1, 11, 2).setFontWeight("bold");
    sheet.getRange(5, 2, 11, 1).setFontColor("#C8F751");
    sheet.getRange(17, 1, 1, 3).setFontWeight("bold").setFontColor("#C8F751");
    sheet.setColumnWidth(1, 230);
    sheet.setColumnWidth(2, 160);
    sheet.setColumnWidth(3, 420);
    sheet.setFrozenRows(4);
  } catch (err) {
    // Formatting is cosmetic; never fail initialisation for it.
  }
  return sheet;
}

function formulaCell_(formula) {
  return { __formula: formula };
}

function ensureGuideSheet_() {
  var ss = getDb_();
  var sheet = ss.getSheetByName("Guide");
  if (!sheet) sheet = ss.insertSheet("Guide");
  var existing = sheet.getLastRow() > 1 ? sheet.getDataRange().getValues() : [];
  var legacyRows = [];
  for (var ei = 1; ei < existing.length; ei++) {
    var section = String(existing[ei][0] || "");
    if (section.indexOf("LEGACY — ") === 0) {
      legacyRows.push([section, String(existing[ei][1] || "")]);
    }
  }
  var rows = [
    ["Section", "Guidance"],
    ["First principles", "Google Sheets is the database. The React app talks only to the Apps Script Web App API. Secrets live in Script Properties, never in a sheet cell or the browser."],
    ["Member status", "Active = a non-cancelled membership covers today. Expired = the latest membership end date has passed. Inactive = no membership yet or a future membership has not started. Cancelled = all memberships are cancelled."],
    ["Membership history", "Creating, renewing and extending always adds a new membership row. Prior rows are never edited except to mark a cancellation."],
    ["Billing", "Subtotal − discount + tax = total. Paid Amount is the sum of payments. Balance = total − paid. Payment status is Unpaid, Partial or Paid."],
    ["Cash vs revenue", "Collections are payments actually received (cash basis). Billed revenue is the total of invoices raised. Outstanding payments are receivable, not income."],
    ["WhatsApp manual", "The app opens wa.me with a prefilled message. That is logged as Opened, not Sent. A human must press send in WhatsApp. Use Confirm sent to record that the admin confirmed sending."],
    ["WhatsApp automatic", "Requires Meta WhatsApp Business Cloud API credentials, approved templates and customer consent. Configure the token in Apps Script Script Properties. Never claim delivery unless the API confirms acceptance."],
    ["Backups", "Google Drive copies are created by the daily maintenance trigger and can be run manually from Settings. Also export CSV/Excel reports for offline records."],
    ["Migration", "The original Excel workbook layout is migrated automatically: title/instruction rows are preserved in this guide, real records are mapped to canonical headers, blank template formula rows are ignored, and a backup is attempted before migration."],
    ["Security", "Passwords are PBKDF2-hashed with per-user salts. Sessions expire. Every sensitive operation checks the administrator role and permissions on the server. The frontend is never the source of authority."],
    ["Support", "If a sheet is renamed or a required column is deleted, run database initialization from the app (Super Admin → Settings → Data) or the Apps Script editor."],
  ];
  // Preserve imported legacy guidance verbatim, after the maintained guide.
  for (var lr = 0; lr < legacyRows.length; lr++) rows.push(legacyRows[lr]);

  sheet.clearContents();
  ensureSheetGridSize_(sheet, rows.length, 2);
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);
  try {
    sheet.getRange(1, 1, 1, 2).setFontWeight("bold").setBackground("#16301F").setFontColor("#E9F5EC");
    sheet.setColumnWidth(1, 220);
    sheet.setColumnWidth(2, 820);
    sheet.setFrozenRows(1);
    sheet.getRange(2, 1, rows.length - 1, 2).setVerticalAlignment("top").setWrap(true);
  } catch (err) { /* cosmetic */ }
  return sheet;
}

function ensureDashboardAndGuide() {
  ensureDashboardSheet_();
  ensureGuideSheet_();
}

/** Installed trigger entry point for daily upkeep and backups. */
function runDailyMaintenance() {
  var result = { statuses: null, backup: null, error: null };
  try {
    result.statuses = refreshMemberStatusesInternal_();
    reconcileDatabase_();
    result.invoices = recalcAllInvoices_();
    result.requestKeys = pruneRequestKeys_();
    result.sessions = pruneExpiredSessions_();
    var settings = readSettings_().values;
    if (settingBool_(settings, "backup_enabled", true)) {
      try {
        result.backup = createBackupCopy_("daily");
      } catch (err) {
        result.backup = { error: err.message };
      }
    }
  } catch (err) {
    result.error = err.message;
    console.error("Daily maintenance failed: " + err.message);
  }
  return result;
}

/** Convenience function for the Apps Script editor. */
function initializeDatabase() {
  var result = initializeDatabaseInternal_({});
  console.log(JSON.stringify(result, null, 2));
  return result;
}
