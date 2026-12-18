/**
 * WhatsApp reminders.
 *
 * Manual mode: the server builds a wa.me link with a prefilled message and logs
 * the attempt as "Opened". It never claims the message was sent — an admin must
 * press send in WhatsApp and then confirm. Confirmation records "Sent".
 *
 * Automatic mode: Meta WhatsApp Business Cloud API only, using approved
 * templates, an access token kept in Script Properties, consent checks,
 * deduplication and bounded retries.
 */

function reminderBusiness_(settings) {
  return {
    name: settingValue_(settings, "gym_name", NWG_APP_NAME),
    address: settingValue_(settings, "gym_address", ""),
    phone: settingValue_(settings, "gym_phone", ""),
    currencySymbol: settingValue_(settings, "currency_symbol", "₹"),
  };
}

function buildReminderMessage_(type, member, context, settings) {
  var business = reminderBusiness_(settings);
  var name = member["Full Name"] || "there";
  var plan = (context && context.plan) || member["Current Plan"] || "membership";
  var date = (context && context.expiryDate) || dateValueIso_(member["Expiry Date"]);
  var prettyDate = formatInTimezone_(parseDateOnly_(date), settingValue_(settings, "timezone", "Asia/Kolkata"), "dd MMM yyyy");
  if (type === "Payment") {
    var balance = context && context.balance !== undefined ? context.balance : 0;
    var invoice = (context && context.invoiceNumber) || "";
    return "Hi " + name + ",\n\nThis is a friendly reminder from " + business.name +
      ". Invoice " + invoice + " shows an outstanding balance of " + business.currencySymbol + " " + Number(balance).toFixed(2) +
      ".\n\nPlease settle it at the front desk or contact us on " + business.phone + ".\n\nThank you!";
  }
  var days = context && context.daysLeft !== undefined ? context.daysLeft : null;
  if (days === null) {
    return "Hi " + name + ", this is a reminder from " + business.name + " about your " + plan + " membership (expiry " + prettyDate + ").";
  }
  if (days > 0) {
    return "Hi " + name + ",\n\nYour " + plan + " membership at " + business.name + " expires on " + prettyDate +
      " — that's " + days + " day" + (days === 1 ? "" : "s") + " from today.\n\nRenew now at the front desk to keep your training going. See you at the gym!";
  }
  if (days === 0) {
    return "Hi " + name + ",\n\nYour " + plan + " membership at " + business.name + " expires today (" + prettyDate + ").\n\nRenew today to keep your streak alive. See you at the gym!";
  }
  return "Hi " + name + ",\n\nYour " + plan + " membership at " + business.name + " expired on " + prettyDate + ".\n\nWe would love to have you back — renew at the front desk and pick up where you left off.";
}

function reminderDedupeKey_(type, context) {
  if (type === "Payment") return "payment|" + String(context.invoiceNumber || "").toLowerCase();
  return "expiry|" + String(context.memberId || "") + "|" + String(context.expiryDate || "") + "|" + String(context.offset || 0);
}

function buildExpiryCandidates_(settings, members, membershipsByMember, options) {
  options = options || {};
  var before = parseDayList_(settingValue_(settings, "reminder_days_before", "5,2,0"));
  var after = parseDayList_(settingValue_(settings, "reminder_days_after", "3"));
  var onExpiry = settingBool_(settings, "reminder_on_expiry", true);
  if (!onExpiry) before = before.filter(function (d) { return d !== 0; });
  var today = todayDate_();
  var out = [];
  members.forEach(function (member) {
    if (member["Deleted At"]) return;
    if (String(member.Status) === "Deleted" || String(member.Status) === "Cancelled") return;
    var expiryIso = dateValueIso_(member["Expiry Date"]);
    if (!expiryIso) return;
    var expiry = dateValue_(member["Expiry Date"]);
    var daysLeft = diffDays_(expiry, today);
    var offset = null;
    if (daysLeft >= 0) {
      if (before.indexOf(daysLeft) !== -1) offset = daysLeft;
    } else if (after.indexOf(-daysLeft) !== -1) {
      offset = -daysLeft;
    }
    if (offset === null) return;
    var list = membershipsByMember[String(member["Member ID"] || "").trim()] || [];
    var latest = list.length ? list.slice().sort(function (a, b) { return compareIsoDates_(b["End Date"], a["End Date"]); })[0] : null;
    var context = {
      memberId: member["Member ID"],
      expiryDate: expiryIso,
      offset: offset,
      daysLeft: daysLeft,
      plan: (latest && latest.Plan) || member["Current Plan"] || "",
    };
    out.push({
      type: "Expiry",
      memberId: member["Member ID"],
      memberName: member["Full Name"],
      phone: member["WhatsApp Number"] || normalizePhone_(member.Phone, settingValue_(settings, "whatsapp_country_code", "91")),
      consent: parseBool_(member["WhatsApp Consent"], false),
      expiryDate: expiryIso,
      daysLeft: daysLeft,
      offset: offset,
      plan: context.plan,
      balance: null,
      invoiceNumber: "",
      dedupeKey: reminderDedupeKey_("Expiry", context),
      message: buildReminderMessage_("Expiry", member, context, settings),
    });
  });
  return out;
}

function buildPaymentCandidates_(settings, members, invoices, options) {
  options = options || {};
  var overdueDays = options.overdueDays === undefined ? 7 : options.overdueDays;
  var memberById = {};
  members.forEach(function (m) { memberById[String(m["Member ID"] || "").trim()] = m; });
  var out = [];
  invoices.forEach(function (invoice) {
    var balance = round2_(safeNumber_(invoice.Balance));
    if (balance <= 0.004) return;
    var age = diffDays_(todayDate_(), dateValue_(invoice["Invoice Date"]));
    if (age < overdueDays) return;
    var member = memberById[String(invoice["Member ID"] || "").trim()];
    if (!member || member["Deleted At"]) return;
    var context = {
      memberId: member["Member ID"],
      invoiceNumber: invoice["Invoice Number"],
      balance: balance,
      daysLeft: null,
    };
    out.push({
      type: "Payment",
      memberId: member["Member ID"],
      memberName: member["Full Name"],
      phone: member["WhatsApp Number"] || normalizePhone_(member.Phone, settingValue_(settings, "whatsapp_country_code", "91")),
      consent: parseBool_(member["WhatsApp Consent"], false),
      expiryDate: dateValueIso_(member["Expiry Date"]),
      daysLeft: null,
      offset: null,
      plan: member["Current Plan"] || "",
      balance: balance,
      invoiceNumber: invoice["Invoice Number"],
      invoiceDate: dateValueIso_(invoice["Invoice Date"]),
      ageDays: age,
      dedupeKey: reminderDedupeKey_("Payment", context),
      message: buildReminderMessage_("Payment", member, context, settings),
    });
  });
  return out;
}

function collectReminderCandidates_(settings) {
  var members = readTable_("Members").objects;
  var memberships = readTable_("Memberships").objects;
  var byMember = {};
  memberships.forEach(function (m) {
    var key = String(m["Member ID"] || "").trim();
    if (!byMember[key]) byMember[key] = [];
    byMember[key].push(m);
  });
  var expiry = buildExpiryCandidates_(settings, members, byMember, {});
  var payment = buildPaymentCandidates_(settings, members, readTable_("Invoices").objects, { overdueDays: 7 });
  var all = expiry.concat(payment);
  all.sort(function (a, b) {
    if (a.type !== b.type) return a.type === "Expiry" ? -1 : 1;
    if (a.daysLeft === null || b.daysLeft === null) return 0;
    return a.daysLeft - b.daysLeft;
  });
  return all;
}

function reminderContactsMap_() {
  var map = {};
  var rows = readTable_("Reminder Log").objects;
  for (var i = 0; i < rows.length; i++) {
    var key = String(rows[i]["Dedupe Key"] || "").trim();
    if (!key) continue;
    var status = String(rows[i].Status || "");
    if (!map[key]) map[key] = { logId: rows[i].ID, status: status, sentAt: isoDateTime_(rows[i]["Sent At"]), attemptedAt: isoDateTime_(rows[i]["Created At"]), attempts: Number(rows[i]["Attempt Count"]) || 0 };
    else {
      var prev = map[key];
      if (status === "Sent" || status === "Delivered" || status === "Read") map[key] = { logId: rows[i].ID, status: status, sentAt: isoDateTime_(rows[i]["Sent At"]), attemptedAt: isoDateTime_(rows[i]["Created At"]), attempts: Number(rows[i]["Attempt Count"]) || 0 };
    }
  }
  return map;
}

function getReminderCandidatesInternal_(auth, body) {
  var settings = readSettings_().values;
  var candidates = collectReminderCandidates_(settings);
  var contacts = reminderContactsMap_();
  var typeFilter = optionalString_(body.type, 20);
  var search = optionalString_(body.search, 120).toLowerCase();
  var includeContacted = parseBool_(body.includeContacted, false);
  var contactMode = settingValue_(settings, "whatsapp_mode", "manual");
  var requireConsent = settingBool_(settings, "reminder_require_consent", true);

  var items = candidates
    .filter(function (c) {
      if (typeFilter && c.type !== typeFilter) return false;
      if (search && [c.memberId, c.memberName, c.phone, c.invoiceNumber].join(" ").toLowerCase().indexOf(search) === -1) return false;
      return true;
    })
    .map(function (c) {
      var contact = contacts[c.dedupeKey];
      var contacted = !!contact && ["Opened", "Queued", "Sent", "Delivered", "Read"].indexOf(String(contact.status)) !== -1;
      return assignInto_(cloneJson_(c), {
        alreadyContacted: contacted,
        lastStatus: contact ? contact.status : "",
        lastSentAt: contact ? contact.sentAt : "",
        logId: contact ? contact.logId : "",
        waLink: buildWaLink_(c.phone, c.message),
        autoAllowed: contactMode !== "manual" && (!requireConsent || c.consent),
        manualAllowed: !!c.phone,
      });
    })
    .filter(function (c) { return includeContacted || !c.alreadyContacted; });

  var counts = {
    expiry: candidates.filter(function (c) { return c.type === "Expiry"; }).length,
    payment: candidates.filter(function (c) { return c.type === "Payment"; }).length,
    due: items.length,
    noConsent: candidates.filter(function (c) { return !c.consent; }).length,
  };
  return {
    items: items,
    counts: counts,
    whatsapp: {
      mode: contactMode,
      configured: !!getScriptProp_(NWG_WHATSAPP_TOKEN_PROPERTY) && !!settingValue_(settings, "whatsapp_phone_number_id", ""),
      requireConsent: requireConsent,
    },
  };
}

function buildWaLink_(phone, message) {
  var digits = normalizeDigits_(phone);
  if (!digits) return "";
  return "https://wa.me/" + digits + "?text=" + encodeURIComponent(message || "");
}

function appendReminderLog_(record) {
  var row = {
    ID: record.ID || generateTechId_("rem"),
    "Member ID": record.memberId || "",
    "Member Name": record.memberName || "",
    "WhatsApp Number": record.phone || "",
    "Expiry Date": record.expiryDate ? dateValue_(record.expiryDate) : null,
    "Reminder Type": record.type || "Expiry",
    "Reminder Mode": record.mode || "Manual",
    Message: record.message || "",
    Status: record.status || "Opened",
    "Sent At": record.sentAt || null,
    Consent: record.consent ? "Yes" : "No",
    "Error Details": record.error || "",
    "Dedupe Key": record.dedupeKey || "",
    "Provider Message ID": record.providerMessageId || "",
    "Attempt Count": record.attemptCount === undefined ? 0 : record.attemptCount,
    "Last Attempt At": record.lastAttemptAt || null,
    "Created At": new Date(),
    "Confirmed By": record.confirmedBy || "",
  };
  if (record.logRowNumber) {
    row.__row = record.logRowNumber;
    updateObject_("Reminder Log", row);
  } else {
    appendObject_("Reminder Log", row);
  }
  return row;
}

function publicReminderLog_(row) {
  return {
    id: row.ID || "",
    memberId: row["Member ID"] || "",
    memberName: row["Member Name"] || "",
    phone: row["WhatsApp Number"] || "",
    phoneDisplay: formatPhoneDisplay_(row["WhatsApp Number"]),
    expiryDate: dateValueIso_(row["Expiry Date"]),
    reminderType: row["Reminder Type"] || "",
    mode: row["Reminder Mode"] || "",
    message: row.Message || "",
    status: row.Status || "",
    sentAt: isoDateTime_(row["Sent At"]),
    consent: parseBool_(row.Consent, false),
    error: row["Error Details"] || "",
    providerMessageId: row["Provider Message ID"] || "",
    attemptCount: Number(row["Attempt Count"]) || 0,
    lastAttemptAt: isoDateTime_(row["Last Attempt At"]),
    createdAt: isoDateTime_(row["Created At"]),
    confirmedBy: row["Confirmed By"] || "",
  };
}

function getReminderLogsInternal_(auth, body) {
  var rows = readTable_("Reminder Log").objects;
  var search = optionalString_(body.search, 120).toLowerCase();
  var status = optionalString_(body.status, 20);
  var mode = optionalString_(body.mode, 20);
  var type = optionalString_(body.type, 20);
  var from = dateValueIso_(body.from);
  var to = dateValueIso_(body.to);

  var items = rows.filter(function (row) {
    if (status && String(row.Status || "") !== status) return false;
    if (mode && String(row["Reminder Mode"] || "") !== mode) return false;
    if (type && String(row["Reminder Type"] || "") !== type) return false;
    var date = dateValueIso_(row["Created At"]);
    if (from && date < from) return false;
    if (to && date > to) return false;
    if (search) {
      var haystack = [row["Member ID"], row["Member Name"], row["WhatsApp Number"], row["Invoice Number"], row.Message].join(" ").toLowerCase();
      if (haystack.indexOf(search) === -1) return false;
    }
    return true;
  });
  items.sort(function (a, b) {
    var at = a["Created At"] instanceof Date ? a["Created At"].getTime() : 0;
    var bt = b["Created At"] instanceof Date ? b["Created At"].getTime() : 0;
    return bt - at;
  });
  var mapped = items.map(publicReminderLog_);
  var paged = paginate_(mapped, body.page, body.pageSize || 25);
  return {
    items: paged.items,
    pagination: { page: paged.page, pageSize: paged.pageSize, total: paged.total, totalPages: paged.totalPages },
    summary: {
      total: mapped.length,
      opened: mapped.filter(function (r) { return r.status === "Opened"; }).length,
      sent: mapped.filter(function (r) { return r.status === "Sent"; }).length,
      delivered: mapped.filter(function (r) { return r.status === "Delivered" || r.status === "Read"; }).length,
      failed: mapped.filter(function (r) { return r.status === "Failed"; }).length,
      skipped: mapped.filter(function (r) { return r.status === "Skipped"; }).length,
    },
    filters: {
      statuses: NWG_REMINDER_STATUSES,
      modes: NWG_REMINDER_MODES,
      types: ["Expiry", "Payment"],
    },
  };
}

function sendManualWhatsAppLinkInternal_(auth, body) {
  var settings = readSettings_().values;
  var memberId = requireString_(body.memberId, "Member ID", { maxLength: 40 });
  var member = findMemberRow_(memberId);
  if (!member) throw nwgError_("NOT_FOUND", "Member " + memberId + " was not found.");
  if (member["Deleted At"]) throw nwgError_("CONFLICT", "This member is deleted. Restore the member first.");
  var phone = validateWhatsApp_(member["WhatsApp Number"] || member.Phone, settingValue_(settings, "whatsapp_country_code", "91"), "WhatsApp number");

  var type = optionalEnum_(body.reminderType, ["Expiry", "Payment"], "Reminder type", "Expiry");
  var context = {
    memberId: memberId,
    expiryDate: dateValueIso_(member["Expiry Date"]),
    daysLeft: member["Expiry Date"] ? diffDays_(dateValue_(member["Expiry Date"]), todayDate_()) : null,
    plan: member["Current Plan"] || "",
    offset: null,
  };
  if (type === "Payment") {
    var invoiceNumber = optionalString_(body.invoiceNumber, 60);
    var invoice = invoiceNumber
      ? findObjectBy_(readTable_("Invoices"), "Invoice Number", invoiceNumber)
      : (function () {
          var list = readTable_("Invoices").objects.filter(function (i) {
            return String(i["Member ID"] || "").trim() === memberId && safeNumber_(i.Balance) > 0.004;
          });
          list.sort(function (a, b) { return compareIsoDates_(a["Invoice Date"], b["Invoice Date"]); });
          return list[0] || null;
        })();
    if (!invoice) throw nwgError_("NOT_FOUND", "This member has no outstanding invoice to remind about.");
    if (String(invoice["Member ID"] || "").trim() !== memberId) throw nwgError_("VALIDATION_ERROR", "The invoice belongs to a different member.");
    if (safeNumber_(invoice.Balance) <= 0.004) throw nwgError_("VALIDATION_ERROR", "Invoice " + invoice["Invoice Number"] + " has no outstanding balance.");
    context.invoiceNumber = invoice["Invoice Number"];
    context.balance = round2_(safeNumber_(invoice.Balance));
    context.expiryDate = dateValueIso_(invoice["Invoice Date"]);
    context.daysLeft = null;
  } else if (!context.expiryDate) {
    throw nwgError_("VALIDATION_ERROR", "This member has no membership expiry date to remind about. Add a membership first.");
  }

  var message = body.message ? requireString_(body.message, "Message", { minLength: 5, maxLength: 2000 }) : buildReminderMessage_(type, member, context, settings);
  var dedupeKey = type === "Payment"
    ? "manual-payment|" + String(context.invoiceNumber).toLowerCase()
    : "manual-expiry|" + memberId + "|" + String(context.expiryDate || "") + "|" + todayIso_();

  var log = appendReminderLog_({
    memberId: memberId,
    memberName: member["Full Name"],
    phone: phone,
    expiryDate: context.expiryDate,
    type: type,
    mode: "Manual",
    message: message,
    status: "Opened",
    sentAt: null,
    consent: parseBool_(member["WhatsApp Consent"], false),
    dedupeKey: dedupeKey,
    attemptCount: 0,
    lastAttemptAt: new Date(),
  });
  logAuditInternal_(auth.admin, "whatsapp_open", "Reminders", memberId, "", { type: type, invoiceNumber: context.invoiceNumber || "" }, "Success", { logId: log.ID, status: "Opened" });
  return {
    logId: log.ID,
    waLink: buildWaLink_(phone, message),
    message: message,
    phone: phone,
    status: "Opened",
    note: "WhatsApp was opened in a new tab with this message. It is not marked as sent until you confirm it.",
  };
}

function confirmManualReminderInternal_(auth, body) {
  var logId = requireString_(body.logId, "Reminder log ID", { maxLength: 60 });
  var row = findObjectBy_(readTable_("Reminder Log"), "ID", logId);
  if (!row) throw nwgError_("NOT_FOUND", "Reminder log entry not found.");
  if (String(row["Reminder Mode"]) !== "Manual") throw nwgError_("VALIDATION_ERROR", "Only manual reminders are confirmed this way.");
  if (String(row.Status) === "Sent" || String(row.Status) === "Delivered" || String(row.Status) === "Read") {
    throw nwgError_("CONFLICT", "This reminder is already marked as sent.");
  }
  if (String(row.Status) !== "Opened" && String(row.Status) !== "Failed" && String(row.Status) !== "Skipped") {
    throw nwgError_("CONFLICT", "This reminder cannot be confirmed from its current status (" + row.Status + ").");
  }
  var before = publicReminderLog_(row);
  row.Status = "Sent";
  row["Sent At"] = new Date();
  row["Confirmed By"] = auth.admin.fullName;
  row["Error Details"] = "";
  updateObject_("Reminder Log", row);
  logAuditInternal_(auth.admin, "whatsapp_confirm_sent", "Reminders", row["Member ID"], before, publicReminderLog_(row), "Success", { logId: logId });
  return { log: publicReminderLog_(row) };
}

function getWhatsAppStatusInternal_(auth, body) {
  var settings = readSettings_().values;
  var token = getScriptProp_(NWG_WHATSAPP_TOKEN_PROPERTY);
  var logs = readTable_("Reminder Log").objects;
  var monthStart = dateOnly_(startOfMonth_(todayDate_()));
  var monthLogs = logs.filter(function (r) { return dateValueIso_(r["Created At"]) >= monthStart; });
  return {
    configured: !!token && !!settingValue_(settings, "whatsapp_phone_number_id", ""),
    tokenConfigured: !!token,
    mode: settingValue_(settings, "whatsapp_mode", "manual"),
    phoneNumberId: settingValue_(settings, "whatsapp_phone_number_id", ""),
    apiVersion: settingValue_(settings, "whatsapp_api_version", "v23.0"),
    templates: {
      expiry: settingValue_(settings, "whatsapp_template_expiry", "membership_expiry_reminder"),
      payment: settingValue_(settings, "whatsapp_template_payment", "payment_reminder"),
      language: settingValue_(settings, "whatsapp_template_language", "en"),
    },
    requireConsent: settingBool_(settings, "reminder_require_consent", true),
    retryLimit: settingInt_(settings, "reminder_retry_limit", 3),
    dailyLimit: settingInt_(settings, "reminder_daily_limit", 50),
    lastRunAt: settingValue_(settings, "reminder_last_run_at", ""),
    lastResult: settingValue_(settings, "reminder_last_result", ""),
    month: {
      opened: monthLogs.filter(function (r) { return r.Status === "Opened"; }).length,
      sent: monthLogs.filter(function (r) { return r.Status === "Sent"; }).length,
      delivered: monthLogs.filter(function (r) { return r.Status === "Delivered" || r.Status === "Read"; }).length,
      failed: monthLogs.filter(function (r) { return r.Status === "Failed"; }).length,
    },
    instructions: "Automatic sending requires a Meta WhatsApp Business account, an approved template, a permanent access token and the phone number ID. The token is stored only in Apps Script Script Properties.",
  };
}

function updateWhatsAppConfigInternal_(auth, body) {
  var settings = readSettings_().values;
  var updates = {};
  if (body.mode !== undefined) updates.whatsapp_mode = validateSettingInput_(findSettingDef_("whatsapp_mode"), body.mode);
  if (body.phoneNumberId !== undefined) updates.whatsapp_phone_number_id = validateSettingInput_(findSettingDef_("whatsapp_phone_number_id"), body.phoneNumberId);
  if (body.apiVersion !== undefined) {
    var version = requireString_(body.apiVersion, "API version", { maxLength: 12, pattern: /^v\d+\.\d+$/, patternMessage: "API version must look like v23.0." });
    updates.whatsapp_api_version = version;
  }
  if (body.templateExpiry !== undefined) updates.whatsapp_template_expiry = requireString_(body.templateExpiry, "Expiry template name", { minLength: 3, maxLength: 120 });
  if (body.templatePayment !== undefined) updates.whatsapp_template_payment = requireString_(body.templatePayment, "Payment template name", { minLength: 3, maxLength: 120 });
  if (body.templateLanguage !== undefined) updates.whatsapp_template_language = requireString_(body.templateLanguage, "Template language", { minLength: 2, maxLength: 20 });
  if (body.requireConsent !== undefined) updates.reminder_require_consent = requireBool_(body.requireConsent, "Require consent") ? "true" : "false";
  if (body.dailyLimit !== undefined) updates.reminder_daily_limit = String(requireInt_(body.dailyLimit, "Daily limit", { min: 1, max: 500 }));
  if (body.retryLimit !== undefined) updates.reminder_retry_limit = String(requireInt_(body.retryLimit, "Retry limit", { min: 0, max: 10 }));

  for (var key in updates) {
    if (!Object.prototype.hasOwnProperty.call(updates, key)) continue;
    updateSettingValue_(key, updates[key], auth.admin.fullName);
  }

  var tokenChanged = false;
  if (body.accessToken !== undefined && String(body.accessToken).trim() !== "") {
    var token = String(body.accessToken).trim();
    if (token.length < 20) throw nwgError_("VALIDATION_ERROR", "The access token looks too short. Paste the full Meta access token.", { field: "accessToken" });
    setScriptProp_(NWG_WHATSAPP_TOKEN_PROPERTY, token);
    tokenChanged = true;
  }
  if (body.clearToken === true) {
    deleteScriptProp_(NWG_WHATSAPP_TOKEN_PROPERTY);
    tokenChanged = true;
  }
  logAuditInternal_(auth.admin, "update_whatsapp_config", "Settings", "", "", { keys: Object.keys(updates), tokenChanged: tokenChanged }, "Success", {});
  return getWhatsAppStatusInternal_(auth, {});
}

function sendWhatsAppTemplate_(to, templateName, language, bodyParams, config) {
  var url = "https://graph.facebook.com/" + config.apiVersion + "/" + config.phoneNumberId + "/messages";
  var payload = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: to,
    type: "template",
    template: {
      name: templateName,
      language: { code: language },
      components: [
        {
          type: "body",
          parameters: (bodyParams || []).map(function (text) { return { type: "text", text: String(text) }; }),
        },
      ],
    },
  };
  var response;
  try {
    response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      headers: { Authorization: "Bearer " + config.token },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });
  } catch (err) {
    throw nwgError_("WHATSAPP_ERROR", "Could not reach the WhatsApp API: " + err.message);
  }
  var code = response.getResponseCode();
  var text = response.getContentText();
  var parsed = null;
  try { parsed = JSON.parse(text); } catch (err) { parsed = null; }
  if (code < 200 || code >= 300) {
    var msg = parsed && parsed.error ? parsed.error.message : text.slice(0, 400);
    throw nwgError_("WHATSAPP_ERROR", "WhatsApp rejected the message (HTTP " + code + "): " + msg);
  }
  var messageId = parsed && parsed.messages && parsed.messages[0] ? parsed.messages[0].id : "";
  return { messageId: messageId, response: parsed };
}

function sendTestWhatsAppInternal_(auth, body) {
  var settings = readSettings_().values;
  var token = getScriptProp_(NWG_WHATSAPP_TOKEN_PROPERTY);
  var phoneNumberId = settingValue_(settings, "whatsapp_phone_number_id", "");
  if (!token || !phoneNumberId) {
    throw nwgError_("CONFIG_ERROR", "Add the Meta access token and phone number ID before sending a test message.");
  }
  var to = validateWhatsApp_(body.phone, settingValue_(settings, "whatsapp_country_code", "91"), "Test phone number");
  var template = settingValue_(settings, "whatsapp_template_expiry", "membership_expiry_reminder");
  var language = settingValue_(settings, "whatsapp_template_language", "en");
  var result = sendWhatsAppTemplate_(to, template, language, ["Test Member", "Monthly", formatInTimezone_(todayDate_(), settingValue_(settings, "timezone", "Asia/Kolkata"), "dd MMM yyyy"), "5"], {
    token: token,
    phoneNumberId: phoneNumberId,
    apiVersion: settingValue_(settings, "whatsapp_api_version", "v23.0"),
  });
  logAuditInternal_(auth.admin, "whatsapp_test", "Reminders", to, "", { template: template, messageId: result.messageId }, "Success", {});
  return { sent: true, messageId: result.messageId, note: "Meta accepted the test message. Delivery depends on the customer's WhatsApp account." };
}

function processScheduledRemindersInternal_(options) {
  options = options || {};
  var settings = readSettings_().values;
  var mode = settingValue_(settings, "whatsapp_mode", "manual");
  if (mode === "manual") return { skipped: true, reason: "WhatsApp mode is manual. Automatic reminders are disabled." };
  var token = getScriptProp_(NWG_WHATSAPP_TOKEN_PROPERTY);
  var phoneNumberId = settingValue_(settings, "whatsapp_phone_number_id", "");
  if (!token || !phoneNumberId) {
    return { skipped: true, reason: "WhatsApp Cloud API is not configured (token or phone number ID missing)." };
  }
  var tz = settingValue_(settings, "timezone", "Asia/Kolkata");
  var nowParts = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH");
  var todayPart = nowParts.slice(0, 10);
  var hourNow = Number(nowParts.slice(11, 13));
  var sendHour = settingInt_(settings, "reminder_send_hour", 10);
  var lastRun = settingValue_(settings, "reminder_last_run_at", "");
  var lastRunDay = lastRun ? String(lastRun).slice(0, 10) : "";
  if (!options.force && lastRunDay === todayPart) {
    return { skipped: true, reason: "Automatic reminders already ran today." };
  }
  if (!options.force && hourNow < sendHour) {
    return { skipped: true, reason: "Reminder send hour is " + sendHour + ":00; it is not time yet." };
  }

  var candidates = collectReminderCandidates_(settings);
  var contacts = reminderContactsMap_();
  var requireConsent = settingBool_(settings, "reminder_require_consent", true);
  var retryLimit = settingInt_(settings, "reminder_retry_limit", 3);
  var dailyLimit = settingInt_(settings, "reminder_daily_limit", 50);
  var apiVersion = settingValue_(settings, "whatsapp_api_version", "v23.0");
  var tplExpiry = settingValue_(settings, "whatsapp_template_expiry", "membership_expiry_reminder");
  var tplPayment = settingValue_(settings, "whatsapp_template_payment", "payment_reminder");
  var language = settingValue_(settings, "whatsapp_template_language", "en");
  var logTable = readTable_("Reminder Log");
  var logByKey = {};
  logTable.objects.forEach(function (row) {
    var key = String(row["Dedupe Key"] || "").trim();
    if (!key) return;
    logByKey[key] = row;
  });

  var result = { attempted: 0, sent: 0, failed: 0, skippedConsent: 0, skippedDuplicate: 0, skippedInvalidPhone: 0, errors: [] };
  for (var i = 0; i < candidates.length; i++) {
    if (result.sent + result.failed >= dailyLimit) break;
    var c = candidates[i];
    if (requireConsent && !c.consent) {
      result.skippedConsent++;
      if (!logByKey[c.dedupeKey]) {
        appendReminderLog_({
          memberId: c.memberId,
          memberName: c.memberName,
          phone: c.phone,
          expiryDate: c.expiryDate,
          type: c.type,
          mode: "Automatic",
          message: c.message,
          status: "Skipped",
          consent: c.consent,
          dedupeKey: c.dedupeKey,
          error: "No WhatsApp consent recorded for this member.",
          attemptCount: 0,
          lastAttemptAt: new Date(),
        });
      }
      continue;
    }
    var existing = logByKey[c.dedupeKey];
    if (existing) {
      var status = String(existing.Status || "");
      if (["Queued", "Sent", "Delivered", "Read", "Opened"].indexOf(status) !== -1) { result.skippedDuplicate++; continue; }
      var attempts = Number(existing["Attempt Count"]) || 0;
      var lastAttempt = existing["Last Attempt At"] instanceof Date ? existing["Last Attempt At"].getTime() : new Date(existing["Last Attempt At"]).getTime();
      if (status === "Failed" || status === "Skipped") {
        if (attempts >= retryLimit) { result.skippedDuplicate++; continue; }
        if (lastAttempt && Date.now() - lastAttempt < NWG_REMINDER_RETRY_MINUTES * 60000) { result.skippedDuplicate++; continue; }
      }
    }
    if (!c.phone) { result.skippedInvalidPhone++; continue; }

    result.attempted++;
    var attemptCount = existing ? (Number(existing["Attempt Count"]) || 0) + 1 : 1;
    var sendResult = null;
    var sendError = null;
    try {
      sendResult = sendWhatsAppTemplate_(
        c.phone,
        c.type === "Payment" ? tplPayment : tplExpiry,
        language,
        c.type === "Payment"
          ? [c.memberName, String(c.invoiceNumber), String(c.balance)]
          : [c.memberName, String(c.plan || "membership"), String(c.expiryDate), String(c.daysLeft === null ? "" : c.daysLeft)],
        { token: token, phoneNumberId: phoneNumberId, apiVersion: apiVersion }
      );
    } catch (err) {
      sendError = err;
    }

    if (sendResult) {
      result.sent++;
      if (existing) {
        existing.Status = "Sent";
        existing["Sent At"] = new Date();
        existing["Provider Message ID"] = sendResult.messageId;
        existing["Attempt Count"] = attemptCount;
        existing["Last Attempt At"] = new Date();
        existing["Error Details"] = "";
        existing["Reminder Mode"] = "Automatic";
        existing.Message = c.message;
        updateObject_("Reminder Log", existing);
      } else {
        appendReminderLog_({
          memberId: c.memberId,
          memberName: c.memberName,
          phone: c.phone,
          expiryDate: c.expiryDate,
          type: c.type,
          mode: "Automatic",
          message: c.message,
          status: "Sent",
          sentAt: new Date(),
          consent: c.consent,
          dedupeKey: c.dedupeKey,
          providerMessageId: sendResult.messageId,
          attemptCount: attemptCount,
          lastAttemptAt: new Date(),
        });
      }
    } else {
      result.failed++;
      if (existing) {
        existing.Status = "Failed";
        existing["Attempt Count"] = attemptCount;
        existing["Last Attempt At"] = new Date();
        existing["Error Details"] = truncate_(sendError ? sendError.message : "Unknown error", 800);
        existing["Reminder Mode"] = "Automatic";
        updateObject_("Reminder Log", existing);
      } else {
        appendReminderLog_({
          memberId: c.memberId,
          memberName: c.memberName,
          phone: c.phone,
          expiryDate: c.expiryDate,
          type: c.type,
          mode: "Automatic",
          message: c.message,
          status: "Failed",
          consent: c.consent,
          dedupeKey: c.dedupeKey,
          error: sendError ? sendError.message : "Unknown error",
          attemptCount: attemptCount,
          lastAttemptAt: new Date(),
        });
      }
      if (result.errors.length < 5) result.errors.push({ memberId: c.memberId, type: c.type, error: sendError ? sendError.message : "Unknown error" });
    }
  }

  var summary = "Sent " + result.sent + ", failed " + result.failed + ", skipped (consent) " + result.skippedConsent + ", skipped (already contacted/retry) " + result.skippedDuplicate + ".";
  updateSettingValue_("reminder_last_run_at", new Date().toISOString(), "system");
  updateSettingValue_("reminder_last_result", truncate_(summary, 900), "system");
  logAuditInternal_(null, "whatsapp_auto_run", "Reminders", "", "", result, result.failed > 0 ? "Partial" : "Success", { summary: summary });
  return assignInto_(result, { summary: summary, ranAt: new Date().toISOString() });
}

/** Time-driven trigger entry point. */
function processScheduledReminders() {
  try {
    var result = processScheduledRemindersInternal_({});
    console.log(JSON.stringify(result));
    return result;
  } catch (err) {
    console.error("Scheduled reminder run failed: " + err.message);
    try {
      updateSettingValue_("reminder_last_result", "Failed: " + err.message, "system");
      logAuditInternal_(null, "whatsapp_auto_run", "Reminders", "", "", { error: err.message }, "Failed", {});
    } catch (inner) { /* ignore */ }
    return { error: err.message };
  }
}
