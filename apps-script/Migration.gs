/**
 * Google Sheets schema normalisation and workbook migration.
 *
 * The source workbook uses title rows + headers on row 3 and pre-filled formula
 * rows down to row 1003. Migration maps real records to the canonical schema,
 * ignores blank template rows, appends missing columns, preserves unknown
 * columns and records anomalies in `_Migration Issues`. Existing records are
 * never silently discarded.
 */

const NWG_SHEET_PRIMARY_HEADERS = {
  Members: "Member ID",
  Plans: "Plan Name",
  Memberships: "Membership ID",
  Invoices: "Invoice Number",
  Payments: "Payment ID",
  Expenses: "Expense ID",
  "Reminder Log": "Member ID",
  Admins: "Email",
  Sessions: "Session Hash",
  Settings: "Key",
  "Audit Log": "Action",
  "Request Keys": "Request Key",
  "_Meta": "Key",
  "_Migration Issues": "Sheet",
  Guide: "Section",
};

const NWG_TECH_ID_PREFIXES = {
  Members: "mem",
  Plans: "plan",
  Memberships: "ms",
  Invoices: "inv",
  Payments: "pay",
  Expenses: "exp",
  "Reminder Log": "rem",
  Admins: "adm",
  Sessions: "ses",
  "Audit Log": "aud",
};

const NWG_DATE_HEADERS = [
  "Date of Birth",
  "Joining Date",
  "Membership Start",
  "Expiry Date",
  "Start Date",
  "End Date",
  "Invoice Date",
  "Payment Date",
  "Expense Date",
  "Sent At",
  "Consent Date",
  "Cancelled At",
  "Deleted At",
  "Last Attempt At",
  "Last Login At",
  "Locked Until",
  "Expires At",
  "Last Seen At",
  "Revoked At",
  "Created At",
  "Updated At",
  "Timestamp",
];

const NWG_MONEY_HEADERS = [
  "Price",
  "Plan Price",
  "Discount",
  "Net Amount",
  "Subtotal",
  "Tax",
  "Total",
  "Paid Amount",
  "Balance",
  "Amount",
];

function inspectSheetState_(name, sheet) {
  var schema = NWG_SCHEMAS[name];
  if (!schema) return { needsMigration: false };
  var lastRow = sheet.getLastRow();
  if (lastRow === 0) return { needsMigration: true, empty: true };
  var lastCol = Math.max(1, sheet.getLastColumn());
  var top = sheet.getRange(1, 1, Math.min(lastRow, 15), lastCol).getValues();
  var found = findHeaderRow_(name, top);
  if (!found) {
    return {
      needsMigration: true,
      unidentifiable: true,
      warning:
        'Sheet "' +
        name +
        '" has data but its header row could not be identified. It was left untouched. Move the headers to row 1 or repair them, then initialize again.',
    };
  }
  if (found.rowIndex === 0) {
    var missing = [];
    for (var i = 0; i < schema.length; i++) {
      if (getHeaderColumnIndex_(found.headers, schema[i]) === -1) missing.push(schema[i]);
    }
    if (missing.length === 0) return { needsMigration: false, headerRow: 1 };
  }
  return { needsMigration: true, headerRow: found.rowIndex + 1, mapping: found.mapping };
}

function findHeaderRow_(name, values) {
  var schema = NWG_SCHEMAS[name];
  var primary = NWG_SHEET_PRIMARY_HEADERS[name] || (schema && schema[0]);
  var best = null;
  var limit = Math.min(values.length, 15);
  for (var r = 0; r < limit; r++) {
    var headers = (values[r] || []).map(function (h) {
      return String(h === null || h === undefined ? "" : h).trim();
    });
    var mapping = buildHeaderMapping_(name, headers);
    var keys = Object.keys(mapping);
    if (!keys.length) continue;
    var score = keys.length;
    if (primary && getHeaderColumnIndex_(headers, primary) !== -1) score += 8;
    var nonEmpty = headers.filter(function (h) { return !!h; }).length;
    if (nonEmpty === 0) continue;
    if (!best || score > best.score) best = { rowIndex: r, headers: headers, mapping: mapping, score: score };
  }
  return best;
}

function buildHeaderMapping_(name, oldHeaders) {
  var schema = NWG_SCHEMAS[name] || [];
  var aliases = NWG_HEADER_ALIASES[name] || {};
  var used = {};
  var mapping = {};
  for (var i = 0; i < schema.length; i++) {
    var newHeader = schema[i];
    var candidates = [newHeader].concat(aliases[newHeader] || []);
    var found = -1;
    for (var c = 0; c < candidates.length && found === -1; c++) {
      var wanted = normalizeHeader_(candidates[c]);
      for (var h = 0; h < oldHeaders.length; h++) {
        if (used[h]) continue;
        if (normalizeHeader_(oldHeaders[h]) === wanted) {
          found = h;
          break;
        }
      }
    }
    if (found !== -1) {
      mapping[newHeader] = found;
      used[found] = true;
    }
  }
  return mapping;
}

function ensureCanonicalSheet_(name, options) {
  options = options || {};
  var ss = getDb_();
  var schema = NWG_SCHEMAS[name];
  if (!schema) return { created: false, migrated: false, warning: "" };
  var sheet = ss.getSheetByName(name);
  var created = false;
  if (!sheet) {
    sheet = ss.insertSheet(name);
    created = true;
  }

  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(1, sheet.getLastColumn());

  if (lastRow === 0) {
    writeCanonicalHeader_(sheet, schema);
    setSheetFormatting_(name, sheet);
    return { created: created, migrated: true, warning: "" };
  }

  var top = sheet.getRange(1, 1, Math.min(lastRow, 15), lastCol).getValues();
  var found = findHeaderRow_(name, top);

  // Unidentifiable non-empty sheet: leave untouched instead of risking data loss.
  if (!found) {
    recordMigrationIssue_(name, 1, "Header row could not be identified; sheet left untouched.", safeJson_(top.slice(0, 5), 4000));
    return {
      created: created,
      migrated: false,
      warning:
        'Sheet "' +
        name +
        '" could not be migrated automatically because its header row was not recognised. Existing data was preserved. Repair the headers (or move them to row 1) and initialize again.',
    };
  }

  // Legacy title rows: preserve the instructional text in the Guide sheet.
  if (found.rowIndex > 0) {
    var guidanceRows = [];
    for (var g = 0; g < found.rowIndex; g++) {
      var row = top[g] || [];
      var parts = [];
      for (var c = 0; c < row.length; c++) {
        if (!isBlankValue_(row[c])) parts.push(String(row[c]).trim());
      }
      if (parts.length) guidanceRows.push(parts.join(" | "));
    }
    if (guidanceRows.length) appendLegacyGuidance_(name, guidanceRows);
    if (name === "Settings") {
      migrateLegacySettings_(sheet, found);
    } else {
      migrateLegacyTable_(name, sheet, found, schema);
    }
    setSheetFormatting_(name, sheet);
    return { created: created, migrated: true, warning: "" };
  }

  // Canonical header is already row 1. Append only missing schema columns so
  // no existing data or extra user columns are ever destroyed.
  var missing = [];
  for (var m = 0; m < schema.length; m++) {
    if (getHeaderColumnIndex_(found.headers, schema[m]) === -1) missing.push(schema[m]);
  }
  if (missing.length) {
    appendMissingColumns_(name, sheet, found.headers, missing);
    setSheetFormatting_(name, sheet);
    return { created: created, migrated: true, warning: "" };
  }

  setSheetFormatting_(name, sheet);
  return { created: created, migrated: false, warning: "" };
}

function writeCanonicalHeader_(sheet, schema) {
  sheet.clearContents();
  try { sheet.clearFormats(); } catch (err) { /* ignore */ }
  sheet.getRange(1, 1, 1, schema.length).setValues([schema.map(function (h) { return safeForSheet_(h); })]);
}

function migrateLegacyTable_(name, sheet, found, schema) {
  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(1, sheet.getLastColumn());
  var data = lastRow > found.rowIndex + 1
    ? sheet.getRange(found.rowIndex + 2, 1, lastRow - found.rowIndex - 1, lastCol).getValues()
    : [];
  var oldHeaders = found.headers;
  var mapping = found.mapping;
  var canonicalHeaders = schema.slice();
  var extraHeaders = [];
  for (var h = 0; h < oldHeaders.length; h++) {
    var oldHeader = oldHeaders[h];
    if (!oldHeader) continue;
    if (getHeaderColumnIndex_(schema, oldHeader) !== -1) continue;
    var hasData = false;
    for (var d = 0; d < data.length; d++) {
      if (!isBlankValue_(data[d][h])) { hasData = true; break; }
    }
    if (hasData) extraHeaders.push(oldHeader);
  }
  var allHeaders = canonicalHeaders.concat(extraHeaders);

  var now = new Date();
  var seen = {};
  var rows = [];
  var issues = 0;

  for (var r = 0; r < data.length; r++) {
    var oldRow = data[r];
    var oldObj = {};
    var any = false;
    for (var c = 0; c < oldHeaders.length; c++) {
      if (!oldHeaders[c]) continue;
      oldObj[oldHeaders[c]] = oldRow[c];
      if (!isBlankValue_(oldRow[c])) any = true;
    }
    if (!any) continue;
    if (shouldSkipLegacyRow_(name, oldObj)) continue;

    var record = {};
    for (var s = 0; s < schema.length; s++) {
      var newHeader = schema[s];
      var idx = mapping[newHeader];
      record[newHeader] = idx === undefined ? defaultValueForHeader_(name, newHeader, now) : oldRow[idx];
    }
    for (var e = 0; e < extraHeaders.length; e++) {
      var extraHeader = extraHeaders[e];
      var oldIdx = getHeaderColumnIndex_(oldHeaders, extraHeader);
      record[extraHeader] = oldIdx === -1 ? "" : oldRow[oldIdx];
    }

    normalizeMigratedRecord_(name, record, now, found.rowIndex + r + 2);

    var key = migrationBusinessKey_(name, record);
    if (key) {
      if (seen[key]) {
        issues++;
        recordMigrationIssue_(
          name,
          found.rowIndex + r + 2,
          "Duplicate business key " + key + " — duplicate row preserved in this log and skipped from the live table.",
          oldObj
        );
        continue;
      }
      seen[key] = true;
    }

    var values = [];
    for (var a = 0; a < allHeaders.length; a++) values.push(safeForSheet_(record[allHeaders[a]]));
    rows.push(values);
  }

  sheet.clearContents();
  try { sheet.clearFormats(); } catch (err) { /* ignore */ }
  ensureSheetGridSize_(sheet, rows.length + 1, allHeaders.length);
  sheet.getRange(1, 1, 1, allHeaders.length).setValues([allHeaders.map(function (h) { return safeForSheet_(h); })]);
  if (rows.length) sheet.getRange(2, 1, rows.length, allHeaders.length).setValues(rows);
  if (issues) {
    recordMigrationIssue_(name, "", issues + " duplicate row(s) were skipped from the live table. See earlier rows for details.", "");
  }
}

function migrateLegacySettings_(sheet, found) {
  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(1, sheet.getLastColumn());
  var data = lastRow > found.rowIndex + 1
    ? sheet.getRange(found.rowIndex + 2, 1, lastRow - found.rowIndex - 1, lastCol).getValues()
    : [];
  var keyIdx = -1;
  var valIdx = -1;
  for (var h = 0; h < found.headers.length; h++) {
    var nh = normalizeHeader_(found.headers[h]);
    if (keyIdx === -1 && (nh === "setting" || nh === "key")) keyIdx = h;
    if (valIdx === -1 && (nh === "value" || nh === "settingvalue")) valIdx = h;
  }
  if (keyIdx === -1) keyIdx = 0;
  if (valIdx === -1) valIdx = 1;

  var now = new Date();
  var records = [];
  var seen = {};
  for (var r = 0; r < data.length; r++) {
    var rawKey = String(data[r][keyIdx] === null || data[r][keyIdx] === undefined ? "" : data[r][keyIdx]).trim();
    if (!rawKey) continue;
    var rawValue = data[r][valIdx] === null || data[r][valIdx] === undefined ? "" : data[r][valIdx];
    var key = NWG_LEGACY_SETTING_KEYS[rawKey.toLowerCase()] || rawKey;
    if (!/^[a-z0-9_]+$/i.test(key)) key = "legacy_" + normalizeHeader_(rawKey).slice(0, 60);
    if (key.indexOf("legacy_") === 0 && !NWG_LEGACY_SETTING_KEYS[rawKey.toLowerCase()]) {
      // Preserve unknown legacy settings without exposing them as active config.
      key = "legacy_" + normalizeHeader_(rawKey).slice(0, 60);
    }
    var value = normalizeLegacySettingValue_(key, rawValue);
    var def = findSettingDef_(key);
    if (seen[key]) {
      recordMigrationIssue_("Settings", found.rowIndex + r + 2, "Duplicate setting key " + key + " — last value kept.", { key: rawKey, value: rawValue });
    }
    seen[key] = true;
    // Replace an earlier duplicate in the output.
    for (var i = 0; i < records.length; i++) {
      if (records[i].Key === key) {
        records.splice(i, 1);
        break;
      }
    }
    records.push({
      Key: key,
      Value: String(value === null || value === undefined ? "" : value),
      Label: def ? def.label : rawKey,
      Description: def ? (def.description || "") : "Imported from the original workbook.",
      "Updated At": now,
      "Updated By": "migration",
    });
  }

  sheet.clearContents();
  try { sheet.clearFormats(); } catch (err) { /* ignore */ }
  var headers = NWG_SCHEMAS.Settings;
  ensureSheetGridSize_(sheet, records.length + 1, headers.length);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers.map(function (x) { return safeForSheet_(x); })]);
  if (records.length) {
    var rows = records.map(function (rec) {
      return headers.map(function (x) { return safeForSheet_(rec[x]); });
    });
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }
}

function findSettingDef_(key) {
  for (var i = 0; i < NWG_SETTING_DEFS.length; i++) {
    if (NWG_SETTING_DEFS[i].key === key) return NWG_SETTING_DEFS[i];
  }
  return null;
}

function normalizeLegacySettingValue_(key, value) {
  var v = String(value === null || value === undefined ? "" : value).trim();
  if (key === "currency") {
    var m = /^([A-Za-z]{3})/.exec(v);
    if (m) return m[1].toUpperCase();
    if (v.indexOf("₹") !== -1) return "INR";
    return v || "INR";
  }
  if (key === "reminder_send_hour") {
    var hm = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(v);
    if (hm) {
      var hour = Number(hm[1]);
      var suffix = (hm[3] || "").toLowerCase();
      if (suffix === "pm" && hour < 12) hour += 12;
      if (suffix === "am" && hour === 12) hour = 0;
      if (hour >= 0 && hour <= 23) return String(hour);
    }
    return "10";
  }
  if (key === "whatsapp_mode") {
    var low = v.toLowerCase();
    if (low.indexOf("both") !== -1 || (low.indexOf("manual") !== -1 && low.indexOf("auto") !== -1)) return "both";
    if (low.indexOf("auto") !== -1) return "automatic";
    if (low.indexOf("manual") !== -1) return "manual";
    return "manual";
  }
  if (key === "reminder_days_before" || key === "reminder_days_after") {
    try { return joinDayList_(v); } catch (err) { return key === "reminder_days_before" ? "5,2,0" : "3"; }
  }
  if (key === "reminder_on_expiry" || key === "reminder_require_consent" || key === "allow_advance_payments" || key === "backup_enabled") {
    return parseBool_(v, false) ? "true" : "false";
  }
  return v;
}

function shouldSkipLegacyRow_(name, oldObj) {
  function get() {
    for (var i = 0; i < arguments.length; i++) {
      var found = "";
      var wanted = normalizeHeader_(arguments[i]);
      for (var k in oldObj) {
        if (!Object.prototype.hasOwnProperty.call(oldObj, k)) continue;
        if (normalizeHeader_(k) === wanted && !isBlankValue_(oldObj[k])) { found = oldObj[k]; break; }
      }
      if (!isBlankValue_(found)) return found;
    }
    return "";
  }
  if (name === "Members") {
    return !get("Member ID") && !get("Full Name") && !get("Phone / WhatsApp", "Phone", "WhatsApp Number");
  }
  if (name === "Plans") return !get("Plan Name");
  if (name === "Memberships") return !get("Membership ID") && !get("Member ID") && !get("Plan Name", "Plan");
  if (name === "Invoices") return !get("Invoice No.", "Invoice Number") && !get("Member ID") && !get("Total (₹)", "Total", "Subtotal (₹)", "Subtotal");
  if (name === "Payments") return !get("Payment ID") && !get("Amount (₹)", "Amount") && !get("Invoice No.", "Invoice Number");
  if (name === "Expenses") return !get("Expense ID") && !get("Amount (₹)", "Amount") && !get("Description");
  if (name === "Reminder Log") return !get("Member ID") && !get("Phone", "WhatsApp Number");
  return false;
}

function migrationBusinessKey_(name, record) {
  if (name === "Members") return String(record["Member ID"] || "").trim().toLowerCase();
  if (name === "Plans") return String(record["Plan Name"] || "").trim().toLowerCase();
  if (name === "Memberships") return String(record["Membership ID"] || "").trim().toLowerCase();
  if (name === "Invoices") return String(record["Invoice Number"] || "").trim().toLowerCase();
  if (name === "Payments") return String(record["Payment ID"] || "").trim().toLowerCase();
  if (name === "Expenses") return String(record["Expense ID"] || "").trim().toLowerCase();
  if (name === "Reminder Log") return String(record.ID || "").trim().toLowerCase();
  return "";
}

function defaultValueForHeader_(name, header, now) {
  if (header === "ID") return generateTechId_(NWG_TECH_ID_PREFIXES[name] || "rec");
  if (header === "Created At" || header === "Updated At" || header === "Timestamp") return now;
  if (header === "Active") return "Yes";
  if (header === "WhatsApp Consent" || header === "Consent") return "No";
  if (header === "Must Change Password") return "Yes";
  if (header === "Role") return name === "Admins" ? "Admin" : "";
  if (header === "Status") return name === "Admins" ? "Active" : "";
  if (header === "Type" && name === "Memberships") return "New";
  if (header === "Attempt Count" || header === "Failed Attempts") return 0;
  if (NWG_MONEY_HEADERS.indexOf(header) !== -1) return 0;
  if (header === "Duration (Days)") return 0;
  return "";
}

function normalizeMigratedRecord_(name, record, now, sourceRow) {
  if (name === "Members") {
    if (!record["Member ID"]) {
      record["Member ID"] = "NWG-MIG-" + String(sourceRow).padStart(4, "0");
      recordMigrationIssue_(name, sourceRow, "Member ID was missing; generated " + record["Member ID"] + ".", record["Full Name"] || "");
    }
    var cc = "91";
    if (record.Phone) record.Phone = normalizeLocalPhone_(record.Phone, cc);
    if (!record["WhatsApp Number"] && record.Phone) record["WhatsApp Number"] = normalizePhone_(record.Phone, cc);
    if (record["WhatsApp Number"]) record["WhatsApp Number"] = normalizePhone_(record["WhatsApp Number"], cc);
    record["Joining Date"] = dateValue_(record["Joining Date"]) || now;
    record["Date of Birth"] = dateValue_(record["Date of Birth"]);
    record["Membership Start"] = dateValue_(record["Membership Start"]);
    record["Expiry Date"] = dateValue_(record["Expiry Date"]);
    record.Gender = optionalEnum_(record.Gender, NWG_GENDERS, "Gender", "");
    record["WhatsApp Consent"] = parseBool_(record["WhatsApp Consent"], false) ? "Yes" : "No";
    record["Consent Date"] = dateValue_(record["Consent Date"]);
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
    record["Updated At"] = record["Updated At"] instanceof Date ? record["Updated At"] : now;
    record["Deleted At"] = dateValue_(record["Deleted At"]);
  } else if (name === "Plans") {
    record["Plan Name"] = cleanText_(record["Plan Name"], 80);
    var dur = Number(record["Duration (Days)"]);
    record["Duration (Days)"] = isFinite(dur) && dur >= 0 ? Math.round(dur) : 0;
    record.Price = round2_(safeNumber_(record.Price));
    record.Active = parseBool_(record.Active, true) ? "Yes" : "No";
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
    record["Updated At"] = record["Updated At"] instanceof Date ? record["Updated At"] : now;
  } else if (name === "Memberships") {
    record["Start Date"] = dateValue_(record["Start Date"]);
    record["End Date"] = dateValue_(record["End Date"]);
    record["Plan Price"] = round2_(safeNumber_(record["Plan Price"]));
    record.Discount = round2_(safeNumber_(record.Discount));
    record["Net Amount"] = round2_(safeNumber_(record["Plan Price"]) - safeNumber_(record.Discount));
    record["Duration (Days)"] = Number(record["Duration (Days)"]) || (record["Start Date"] && record["End Date"] ? diffDays_(record["End Date"], record["Start Date"]) + 1 : 0);
    record.Type = optionalEnum_(record.Type, NWG_MEMBERSHIP_TYPES, "Type", record["Previous Membership ID"] ? "Renewal" : "New");
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
    record.Status = deriveMembershipStatus_(record);
  } else if (name === "Invoices") {
    record["Invoice Date"] = dateValue_(record["Invoice Date"]) || now;
    record.Subtotal = round2_(safeNumber_(record.Subtotal));
    record.Discount = round2_(safeNumber_(record.Discount));
    record.Tax = round2_(safeNumber_(record.Tax));
    var total = round2_(safeNumber_(record.Subtotal) - safeNumber_(record.Discount) + safeNumber_(record.Tax));
    if (!record.Total) record.Total = total; else record.Total = round2_(safeNumber_(record.Total));
    if (!record["Invoice Number"]) {
      record["Invoice Number"] = "INV-MIG-" + String(sourceRow).padStart(4, "0");
      recordMigrationIssue_(name, sourceRow, "Invoice number missing; generated " + record["Invoice Number"] + ".", record["Member ID"] || "");
    }
    record["Paid Amount"] = round2_(safeNumber_(record["Paid Amount"]));
    record.Balance = round2_(Math.max(0, safeNumber_(record.Total) - safeNumber_(record["Paid Amount"])));
    record["Payment Status"] = record.Balance <= 0 ? "Paid" : record["Paid Amount"] > 0 ? "Partial" : "Unpaid";
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
  } else if (name === "Payments") {
    record["Payment Date"] = dateValue_(record["Payment Date"]) || now;
    record.Amount = round2_(safeNumber_(record.Amount));
    record["Payment Method"] = optionalEnum_(record["Payment Method"], NWG_PAYMENT_METHODS, "Payment Method", "Other");
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
    if (!record["Payment ID"]) {
      record["Payment ID"] = "PAY-MIG-" + String(sourceRow).padStart(4, "0");
      recordMigrationIssue_(name, sourceRow, "Payment ID missing; generated " + record["Payment ID"] + ".", record["Invoice Number"] || "");
    }
  } else if (name === "Expenses") {
    record["Expense Date"] = dateValue_(record["Expense Date"]) || now;
    record.Amount = round2_(safeNumber_(record.Amount));
    record.Category = optionalEnum_(record.Category, NWG_EXPENSE_CATEGORIES, "Category", "Other");
    record["Payment Method"] = optionalEnum_(record["Payment Method"], NWG_PAYMENT_METHODS, "Payment Method", "Other");
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
  } else if (name === "Reminder Log") {
    record["Expiry Date"] = dateValue_(record["Expiry Date"]);
    record["Reminder Mode"] = optionalEnum_(record["Reminder Mode"], NWG_REMINDER_MODES, "Reminder Mode", "Manual");
    record.Status = optionalEnum_(record.Status, NWG_REMINDER_STATUSES, "Status", "Opened");
    record.Consent = parseBool_(record.Consent, false) ? "Yes" : "No";
    record["Sent At"] = dateValue_(record["Sent At"]);
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
    record["Attempt Count"] = Number(record["Attempt Count"]) || 0;
  }
}

function appendMissingColumns_(name, sheet, existingHeaders, missing) {
  var schema = NWG_SCHEMAS[name];
  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(1, sheet.getLastColumn());
  var data = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  var startCol = Math.max(existingHeaders.length, lastCol) + 1;
  var now = new Date();
  var matrix = [];
  var headerRow = existingHeaders.slice();
  while (headerRow.length < startCol - 1) headerRow.push("");
  for (var m = 0; m < missing.length; m++) headerRow.push(missing[m]);
  sheet.getRange(1, 1, 1, headerRow.length).setValues([headerRow.map(function (h) { return safeForSheet_(h); })]);

  var phoneCol = getHeaderColumnIndex_(existingHeaders, "Phone");
  var waCol = getHeaderColumnIndex_(existingHeaders, "WhatsApp Number");
  for (var r = 0; r < data.length; r++) {
    var row = data[r];
    var any = false;
    for (var c = 0; c < row.length; c++) { if (!isBlankValue_(row[c])) { any = true; break; } }
    if (!any) continue;
    var newVals = [];
    for (var mi = 0; mi < missing.length; mi++) {
      var header = missing[mi];
      var value = defaultValueForHeader_(name, header, now);
      if (header === "WhatsApp Number" && phoneCol !== -1 && !isBlankValue_(row[phoneCol])) {
        value = normalizePhone_(row[phoneCol], "91");
      } else if (header === "Phone" && waCol !== -1 && !isBlankValue_(row[waCol])) {
        value = normalizeLocalPhone_(row[waCol], "91");
      } else if (header === "Member ID" && name === "Members") {
        value = "NWG-MIG-" + String(r + 2).padStart(4, "0");
      } else if (header === "Membership ID" && name === "Memberships") {
        value = "MS-MIG-" + String(r + 2).padStart(4, "0");
      } else if (header === "Invoice Number" && name === "Invoices") {
        value = "INV-MIG-" + String(r + 2).padStart(4, "0");
      } else if (header === "Payment ID" && name === "Payments") {
        value = "PAY-MIG-" + String(r + 2).padStart(4, "0");
      } else if (header === "Expense ID" && name === "Expenses") {
        value = "EXP-MIG-" + String(r + 2).padStart(4, "0");
      } else if (header === "Joining Date" && name === "Members") {
        value = now;
      } else if (header === "Plan Price" && name === "Memberships") {
        value = 0;
      } else if (header === "Net Amount" && name === "Memberships") {
        var pp = getHeaderColumnIndex_(existingHeaders, "Plan Price");
        var dd = getHeaderColumnIndex_(existingHeaders, "Discount");
        value = round2_((pp !== -1 ? safeNumber_(row[pp]) : 0) - (dd !== -1 ? safeNumber_(row[dd]) : 0));
      } else if (header === "Total" && name === "Invoices") {
        var st = getHeaderColumnIndex_(existingHeaders, "Subtotal");
        var di = getHeaderColumnIndex_(existingHeaders, "Discount");
        var tx = getHeaderColumnIndex_(existingHeaders, "Tax");
        value = round2_((st !== -1 ? safeNumber_(row[st]) : 0) - (di !== -1 ? safeNumber_(row[di]) : 0) + (tx !== -1 ? safeNumber_(row[tx]) : 0));
      } else if (header === "Balance" && name === "Invoices") {
        var tt = getHeaderColumnIndex_(existingHeaders, "Total");
        var pd = getHeaderColumnIndex_(existingHeaders, "Paid Amount");
        value = round2_(Math.max(0, (tt !== -1 ? safeNumber_(row[tt]) : 0) - (pd !== -1 ? safeNumber_(row[pd]) : 0)));
      } else if (header === "Payment Status" && name === "Invoices") {
        var bal = getHeaderColumnIndex_(existingHeaders, "Balance");
        var paid = getHeaderColumnIndex_(existingHeaders, "Paid Amount");
        value = bal !== -1 && safeNumber_(row[bal]) <= 0 ? "Paid" : paid !== -1 && safeNumber_(row[paid]) > 0 ? "Partial" : "Unpaid";
      }
      newVals.push(safeForSheet_(value));
    }
    matrix.push(newVals);
  }
  if (matrix.length) {
    ensureSheetGridSize_(sheet, data.length + 1, startCol + missing.length - 1);
    sheet.getRange(2, startCol, matrix.length, missing.length).setValues(matrix);
  }
}

function ensureSheetGridSize_(sheet, rows, cols) {
  try {
    if (sheet.getMaxRows() < rows) sheet.insertRowsAfter(sheet.getMaxRows(), rows - sheet.getMaxRows());
    if (sheet.getMaxColumns() < cols) sheet.insertColumnsAfter(sheet.getMaxColumns(), cols - sheet.getMaxColumns());
  } catch (err) {
    // Grid usually auto-expands on setValues; ignore if not supported.
  }
}

function appendLegacyGuidance_(source, lines) {
  if (!lines || !lines.length) return;
  var ss = getDb_();
  var sheet = ss.getSheetByName("Guide");
  if (!sheet) sheet = ss.insertSheet("Guide");
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, 2).setValues([["Section", "Guidance"]]);
  }
  var existing = sheet.getLastRow() > 1 ? sheet.getDataRange().getValues() : [];
  var existingSet = {};
  for (var i = 1; i < existing.length; i++) {
    existingSet[String(existing[i][0] || "") + "\u0000" + String(existing[i][1] || "")] = true;
  }
  var rows = [];
  for (var l = 0; l < Math.min(lines.length, 20); l++) {
    var text = cleanText_(lines[l], 2000);
    if (!text) continue;
    var section = "LEGACY — " + source + " — line " + (l + 1);
    var key = section + "\u0000" + text;
    if (existingSet[key]) continue;
    rows.push([section, text]);
  }
  if (rows.length) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, 2).setValues(rows);
  }
}

function setSheetFormatting_(name, sheet) {
  var info = sheetHeaderMap_(sheet);
  var headers = info.headers;
  var maxRows = Math.max(sheet.getMaxRows(), 2);
  try {
    sheet.setFrozenRows(1);
  } catch (err) { /* ignore */ }

  // Header style.
  try {
    var headerRange = sheet.getRange(1, 1, 1, Math.max(1, headers.length));
    headerRange
      .setFontWeight("bold")
      .setBackground("#16301F")
      .setFontColor("#E9F5EC")
      .setVerticalAlignment("middle")
      .setWrap(true);
    sheet.setRowHeight(1, 34);
  } catch (err) { /* ignore */ }

  var widths = {
    ID: 110,
    "Member ID": 120,
    "Full Name": 210,
    Gender: 90,
    Phone: 130,
    "WhatsApp Number": 150,
    Address: 300,
    "Date of Birth": 120,
    "Joining Date": 120,
    "Current Plan": 130,
    "Membership Start": 130,
    "Expiry Date": 120,
    Status: 110,
    "Emergency Contact": 170,
    "Profile Image URL": 200,
    Notes: 280,
    "WhatsApp Consent": 140,
    "Plan Name": 150,
    "Duration (Days)": 120,
    Price: 110,
    Active: 80,
    Description: 300,
    "Membership ID": 140,
    Plan: 140,
    Type: 100,
    "Start Date": 120,
    "End Date": 120,
    "Plan Price": 110,
    Discount: 100,
    "Net Amount": 120,
    "Previous Membership ID": 170,
    "Invoice Number": 150,
    "Invoice Date": 120,
    "Member ID ": 120,
    "Membership ID ": 150,
    Subtotal: 110,
    Tax: 90,
    Total: 110,
    "Paid Amount": 110,
    Balance: 110,
    "Payment Status": 120,
    "Payment ID": 130,
    "Payment Date": 120,
    Amount: 110,
    "Payment Method": 130,
    "Transaction Reference": 190,
    "Received By": 140,
    "Expense ID": 130,
    "Expense Date": 120,
    Category: 140,
    "Recorded By": 140,
    "Reminder Type": 150,
    "Reminder Mode": 120,
    "Sent At": 150,
    Consent: 90,
    "Error Details": 240,
    "Provider Message ID": 190,
    Email: 230,
    Role: 110,
    Permissions: 260,
    "Must Change Password": 150,
    "Last Login At": 150,
    "Failed Attempts": 120,
    "Locked Until": 150,
  };
  for (var c = 0; c < headers.length; c++) {
    var h = headers[c];
    if (!h) continue;
    try {
      sheet.setColumnWidth(c + 1, widths[h] || (h.indexOf("Name") !== -1 ? 190 : 140));
    } catch (err) { /* ignore */ }
  }

  // Number formats.
  for (var f = 0; f < headers.length; f++) {
    var header = headers[f];
    if (!header) continue;
    try {
      if (NWG_DATE_HEADERS.indexOf(header) !== -1) {
        var isTimeField = header === "Sent At" || header === "Last Attempt At" || header === "Last Login At" || header === "Created At" || header === "Updated At" || header === "Timestamp" || header === "Expires At" || header === "Last Seen At" || header === "Revoked At" || header === "Locked Until";
        sheet.getRange(2, f + 1, maxRows - 1, 1).setNumberFormat(isTimeField ? "yyyy-mm-dd hh:mm" : "yyyy-mm-dd");
      } else if (NWG_MONEY_HEADERS.indexOf(header) !== -1) {
        sheet.getRange(2, f + 1, maxRows - 1, 1).setNumberFormat("#,##0.00");
      } else if (header === "Phone" || header === "WhatsApp Number" || header.indexOf("ID") !== -1 || header.indexOf("Number") !== -1) {
        sheet.getRange(2, f + 1, maxRows - 1, 1).setNumberFormat("@");
      }
    } catch (err) { /* ignore */ }
  }

  // Data validation lists.
  var lists = {
    Gender: NWG_GENDERS,
    Status: name === "Members" ? NWG_MEMBER_STATUSES : name === "Memberships" ? ["Active", "Expired", "Cancelled"] : name === "Admins" ? ["Active", "Disabled"] : name === "Reminder Log" ? NWG_REMINDER_STATUSES : null,
    "Payment Status": NWG_PAYMENT_STATUSES,
    Active: ["Yes", "No"],
    "Payment Method": NWG_PAYMENT_METHODS,
    Category: NWG_EXPENSE_CATEGORIES,
    Role: ["Super Admin", "Admin"],
    Type: NWG_MEMBERSHIP_TYPES,
    "Reminder Mode": NWG_REMINDER_MODES,
    Consent: ["Yes", "No"],
    "WhatsApp Consent": ["Yes", "No"],
  };
  for (var l = 0; l < headers.length; l++) {
    var list = lists[headers[l]];
    if (!list) continue;
    try {
      var rule = SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(true).build();
      sheet.getRange(2, l + 1, maxRows - 1, 1).setDataValidation(rule);
    } catch (err) { /* ignore */ }
  }

  // Hide technical/secret columns.
  var hide = {
    Admins: ["Password Hash"],
    Sessions: ["Session Hash"],
    Members: ["ID"],
    Memberships: ["ID"],
    Invoices: ["ID"],
    Payments: ["ID"],
    Expenses: ["ID"],
    Plans: ["ID"],
    "Reminder Log": ["ID"],
    "Audit Log": ["ID"],
  };
  if (hide[name]) {
    for (var hh = 0; hh < hide[name].length; hh++) {
      var col = getHeaderColumnIndex_(headers, hide[name][hh]);
      if (col !== -1) {
        try { sheet.hideColumns(col + 1); } catch (err) { /* ignore */ }
      }
    }
  }

  // Status conditional formatting.
  var statusCol = getHeaderColumnIndex_(headers, "Status");
  if (statusCol !== -1) {
    try {
      var rng = sheet.getRange(2, statusCol + 1, maxRows - 1, 1);
      var rules = sheet.getConditionalFormatRules().filter(function (r) {
        var a1 = r.getRanges().map(function (x) { return x.getA1Notation(); }).join(",");
        return a1.indexOf(columnLetter_(statusCol) + "2") !== 0;
      });
      rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Active").setBackground("#DDF5C7").setFontColor("#1F4A2B").setRanges([rng]).build());
      rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Expired").setBackground("#FBE0DE").setFontColor("#7A211D").setRanges([rng]).build());
      rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Cancelled").setBackground("#F1E8D8").setFontColor("#6B4D16").setRanges([rng]).build());
      sheet.setConditionalFormatRules(rules);
    } catch (err) { /* ignore */ }
  }
}
