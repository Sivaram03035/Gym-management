/**
 * Members module: CRUD, search/filtering, soft delete, consent and profile.
 * A member is created independently of a membership; an optional initial
 * membership can be created in the same request for the Add Member flow.
 */

function publicMember_(row, settings) {
  var cc = (settings && settings.whatsapp_country_code) || "91";
  var phone = normalizeLocalPhone_(row.Phone, cc);
  var whatsapp = String(row["WhatsApp Number"] || "").trim() || normalizePhone_(phone, cc);
  return {
    id: row.ID || "",
    memberId: row["Member ID"] || "",
    fullName: row["Full Name"] || "",
    gender: row.Gender || "",
    phone: phone,
    phoneDisplay: formatPhoneDisplay_(phone),
    whatsappNumber: whatsapp,
    whatsappDisplay: formatPhoneDisplay_(whatsapp),
    address: row.Address || "",
    dateOfBirth: dateValueIso_(row["Date of Birth"]),
    joiningDate: dateValueIso_(row["Joining Date"]),
    currentPlan: row["Current Plan"] || "",
    membershipStart: dateValueIso_(row["Membership Start"]),
    expiryDate: dateValueIso_(row["Expiry Date"]),
    status: row.Status || "Inactive",
    emergencyContact: row["Emergency Contact"] || "",
    profileImageUrl: row["Profile Image URL"] || "",
    notes: row.Notes || "",
    whatsappConsent: parseBool_(row["WhatsApp Consent"], false),
    consentDate: dateValueIso_(row["Consent Date"]),
    createdAt: isoDateTime_(row["Created At"]),
    updatedAt: isoDateTime_(row["Updated At"]),
    deletedAt: isoDateTime_(row["Deleted At"]),
    daysToExpiry: row["Expiry Date"] ? diffDays_(dateValue_(row["Expiry Date"]), todayDate_()) : null,
  };
}

function sessionPhoneCountryCode_(settings) {
  return (settings && settings.whatsapp_country_code) || "91";
}

function assertMemberIdUnique_(memberId, exceptRow) {
  var table = readTable_("Members");
  var wanted = String(memberId).trim().toLowerCase();
  for (var i = 0; i < table.objects.length; i++) {
    var row = table.objects[i];
    if (exceptRow && row.__row === exceptRow) continue;
    if (String(row["Member ID"] || "").trim().toLowerCase() === wanted) {
      throw nwgError_("DUPLICATE", "Member ID " + memberId + " is already in use.", { field: "memberId" });
    }
  }
}

function findMemberRow_(memberId) {
  var table = readTable_("Members");
  return findObjectBy_(table, "Member ID", memberId);
}

function getMemberRowOrThrow_(memberId) {
  var row = findMemberRow_(memberId);
  if (!row) throw nwgError_("NOT_FOUND", "Member " + memberId + " was not found.");
  return row;
}

function buildMemberPayload_(body, settings) {
  var cc = sessionPhoneCountryCode_(settings);
  var fullName = requireString_(body.fullName, "Full name", { minLength: 2, maxLength: 120 });
  var phone = validatePhone_(body.phone, cc, "Phone number");
  var whatsappInput = body.whatsappNumber || phone;
  var whatsapp = validateWhatsApp_(whatsappInput, cc, "WhatsApp number");
  var gender = optionalEnum_(body.gender, NWG_GENDERS, "Gender", "");
  var payload = {
    "Full Name": fullName,
    Gender: gender,
    Phone: phone,
    "WhatsApp Number": whatsapp,
    Address: optionalString_(body.address, 500),
    "Date of Birth": dateValue_(body.dateOfBirth),
    "Joining Date": dateValue_(body.joiningDate) || todayDate_(),
    "Emergency Contact": optionalString_(body.emergencyContact, 120),
    "Profile Image URL": optionalString_(body.profileImageUrl, 500),
    Notes: optionalString_(body.notes, 2000),
  };
  var consent = parseBool_(body.whatsappConsent, false);
  payload["WhatsApp Consent"] = consent ? "Yes" : "No";
  payload["Consent Date"] = consent ? dateValue_(body.consentDate) || todayDate_() : null;
  if (payload["Profile Image URL"] && !/^https?:\/\//i.test(payload["Profile Image URL"])) {
    throw nwgError_("VALIDATION_ERROR", "Profile image URL must start with http:// or https://.", { field: "profileImageUrl" });
  }
  return payload;
}

function findDuplicateMemberByPhone_(phone, exceptRow) {
  var table = readTable_("Members");
  var local = normalizeLocalPhone_(phone, "91");
  for (var i = 0; i < table.objects.length; i++) {
    var row = table.objects[i];
    if (exceptRow && row.__row === exceptRow) continue;
    if (row["Deleted At"]) continue;
    if (normalizeLocalPhone_(row.Phone, "91") === local) return row;
  }
  return null;
}

function getMembersInternal_(auth, body) {
  var settings = readSettings_().values;
  var table = readTable_("Members");
  var search = optionalString_(body.search, 120).toLowerCase();
  var status = optionalString_(body.status, 20);
  var plan = optionalString_(body.plan, 80);
  var gender = optionalString_(body.gender, 20);
  var includeDeleted = parseBool_(body.includeDeleted, false);
  var expiringWithin = body.expiringWithin === undefined || body.expiringWithin === "" ? null : requireInt_(body.expiringWithin, "Expiring within days", { min: 0, max: 365 });

  var items = table.objects.filter(function (row) {
    if (!includeDeleted && (row["Deleted At"] || String(row.Status) === "Deleted")) return false;
    if (status && String(row.Status || "") !== status) return false;
    if (plan && String(row["Current Plan"] || "") !== plan) return false;
    if (gender && String(row.Gender || "") !== gender) return false;
    if (search) {
      var haystack = [row["Member ID"], row["Full Name"], row.Phone, row["WhatsApp Number"], row.Address, row["Current Plan"]]
        .join(" ")
        .toLowerCase();
      if (haystack.indexOf(search) === -1) return false;
    }
    if (expiringWithin !== null) {
      var exp = dateValueIso_(row["Expiry Date"]);
      if (!exp) return false;
      var days = diffDays_(dateValue_(row["Expiry Date"]), todayDate_());
      if (days < 0 || days > expiringWithin) return false;
    }
    return true;
  });

  var sortKey = optionalString_(body.sortBy, 40) || "created";
  var dir = String(body.sortDir || "desc").toLowerCase() === "asc" ? "asc" : "desc";
  var sorters = {
    name: function (r) { return String(r["Full Name"] || ""); },
    memberId: function (r) { return String(r["Member ID"] || ""); },
    expiry: function (r) { return dateValueIso_(r["Expiry Date"]); },
    status: function (r) { return String(r.Status || ""); },
    created: function (r) { return r["Created At"] instanceof Date ? r["Created At"].getTime() : 0; },
  };
  var sorter = sorters[sortKey] || sorters.created;
  items.sort(function (a, b) {
    var av = sorter(a);
    var bv = sorter(b);
    if (av === bv) return 0;
    var cmp = av < bv ? -1 : 1;
    return dir === "asc" ? cmp : -cmp;
  });

  var mapped = items.map(function (row) { return publicMember_(row, settings); });
  var paged = paginate_(mapped, body.page, body.pageSize || 25);

  var all = readTable_("Members").objects;
  var summary = {
    total: all.filter(function (r) { return !r["Deleted At"] && String(r.Status) !== "Deleted"; }).length,
    active: all.filter(function (r) { return String(r.Status) === "Active"; }).length,
    expired: all.filter(function (r) { return String(r.Status) === "Expired"; }).length,
    inactive: all.filter(function (r) { return String(r.Status) === "Inactive"; }).length,
    expiringSoon: all.filter(function (r) {
      if (!r["Expiry Date"] || String(r.Status) !== "Active") return false;
      var d = diffDays_(dateValue_(r["Expiry Date"]), todayDate_());
      return d >= 0 && d <= settingInt_(settings, "dashboard_expiring_days", 5);
    }).length,
  };

  return {
    items: paged.items,
    pagination: { page: paged.page, pageSize: paged.pageSize, total: paged.total, totalPages: paged.totalPages },
    summary: summary,
    plans: uniqueStrings_(table.objects.map(function (r) { return r["Current Plan"]; })).sort(),
  };
}

function getMemberByIdInternal_(auth, body) {
  var memberId = requireString_(body.memberId, "Member ID", { maxLength: 40 });
  var settings = readSettings_().values;
  var row = getMemberRowOrThrow_(memberId);
  var membershipsTable = readTable_("Memberships");
  var memberships = membershipsTable.objects
    .filter(function (m) { return String(m["Member ID"] || "").trim() === String(memberId).trim(); })
    .sort(function (a, b) { return compareIsoDates_(b["Start Date"], a["Start Date"]); });

  var invoicesTable = readTable_("Invoices");
  var invoices = invoicesTable.objects.filter(function (i) { return String(i["Member ID"] || "").trim() === String(memberId).trim(); });
  var invoiceNumbers = {};
  invoices.forEach(function (i) { invoiceNumbers[String(i["Invoice Number"] || "").toLowerCase()] = true; });

  var paymentsTable = readTable_("Payments");
  var payments = paymentsTable.objects.filter(function (p) {
    return String(p["Member ID"] || "").trim() === String(memberId).trim() || invoiceNumbers[String(p["Invoice Number"] || "").toLowerCase()];
  });

  var remindersTable = readTable_("Reminder Log");
  var reminders = remindersTable.objects.filter(function (r) { return String(r["Member ID"] || "").trim() === String(memberId).trim(); });

  var totals = {
    billed: round2_(sum_(invoices, function (i) { return i.Total; })),
    paid: round2_(sum_(payments, function (p) { return p.Amount; })),
    outstanding: round2_(sum_(invoices, function (i) { return i.Balance; })),
    memberships: memberships.length,
    payments: payments.length,
  };

  return {
    member: publicMember_(row, settings),
    memberships: memberships.map(function (m) { return publicMembership_(m); }),
    invoices: invoices.map(function (i) { return publicInvoice_(i); }).sort(function (a, b) { return b.invoiceDate < a.invoiceDate ? -1 : 1; }),
    payments: payments.map(function (p) { return publicPayment_(p); }).sort(function (a, b) { return b.paymentDate < a.paymentDate ? -1 : 1; }),
    reminders: reminders.slice(-20).reverse().map(function (r) { return publicReminderLog_(r); }),
    totals: totals,
  };
}

function createMemberInternal_(auth, body) {
  var settings = readSettings_().values;
  ensureDatabaseReady_();
  var payload = buildMemberPayload_(body, settings);
  var duplicate = findDuplicateMemberByPhone_(payload.Phone, null);
  if (duplicate && !parseBool_(body.allowDuplicatePhone, false)) {
    throw nwgError_(
      "DUPLICATE",
      "A member with this phone number already exists (" + duplicate["Member ID"] + " — " + duplicate["Full Name"] + "). Open that member or confirm that a different person shares the number.",
      { field: "phone", memberId: duplicate["Member ID"] }
    );
  }
  var memberId = optionalString_(body.memberId, 40);
  if (!memberId) memberId = generateMemberId_(settings);
  assertMemberIdUnique_(memberId, null);

  var now = new Date();
  payload.ID = generateTechId_("mem");
  payload["Member ID"] = memberId;
  payload.Status = "Inactive";
  payload["Current Plan"] = "";
  payload["Membership Start"] = null;
  payload["Expiry Date"] = null;
  payload["Created At"] = now;
  payload["Updated At"] = now;
  payload["Deleted At"] = null;
  appendObject_("Members", payload);

  var memberRow = findMemberRow_(memberId);
  var membershipResult = null;
  if (body.initialMembership && isPlainObject_(body.initialMembership)) {
    try {
      membershipResult = createMembershipInternal_(auth, assignInto_(cloneJson_(body.initialMembership), { memberId: memberId }), { skipOwnAudit: true });
    } catch (err) {
      // Keep the member (already written) but surface the membership error so the
      // admin can retry from the member profile without losing the record.
      logAuditInternal_(auth.admin, "create_membership_failed", "Memberships", memberId, "", err.message, "Failed", {});
      throw nwgError_(
        err.code || "INTERNAL_ERROR",
        "Member " + memberId + " was created, but the first membership could not be created: " + err.message,
        { memberId: memberId, memberCreated: true }
      );
    }
  }

  logAuditInternal_(auth.admin, "create_member", "Members", memberId, "", publicMember_(memberRow, settings), "Success", {});
  return {
    member: publicMember_(findMemberRow_(memberId), settings),
    membership: membershipResult ? membershipResult.membership : null,
    invoice: membershipResult ? membershipResult.invoice : null,
    payment: membershipResult ? membershipResult.payment : null,
  };
}

function updateMemberInternal_(auth, body) {
  var settings = readSettings_().values;
  var memberId = requireString_(body.memberId, "Member ID", { maxLength: 40 });
  var row = getMemberRowOrThrow_(memberId);
  var before = publicMember_(row, settings);
  var now = new Date();

  if (body.fullName !== undefined) {
    row["Full Name"] = requireString_(body.fullName, "Full name", { minLength: 2, maxLength: 120 });
  }
  if (body.gender !== undefined) row.Gender = optionalEnum_(body.gender, NWG_GENDERS, "Gender", "");
  if (body.phone !== undefined) {
    var phone = validatePhone_(body.phone, sessionPhoneCountryCode_(settings), "Phone number");
    var duplicate = findDuplicateMemberByPhone_(phone, row.__row);
    if (duplicate && !parseBool_(body.allowDuplicatePhone, false)) {
      throw nwgError_("DUPLICATE", "Another member already uses this phone number (" + duplicate["Member ID"] + ").", { field: "phone" });
    }
    row.Phone = phone;
    if (body.whatsappNumber === undefined) row["WhatsApp Number"] = normalizePhone_(phone, sessionPhoneCountryCode_(settings));
  }
  if (body.whatsappNumber !== undefined) {
    row["WhatsApp Number"] = validateWhatsApp_(body.whatsappNumber, sessionPhoneCountryCode_(settings), "WhatsApp number");
  }
  if (body.address !== undefined) row.Address = optionalString_(body.address, 500);
  if (body.dateOfBirth !== undefined) row["Date of Birth"] = dateValue_(body.dateOfBirth);
  if (body.joiningDate !== undefined) row["Joining Date"] = dateValue_(body.joiningDate) || row["Joining Date"];
  if (body.emergencyContact !== undefined) row["Emergency Contact"] = optionalString_(body.emergencyContact, 120);
  if (body.profileImageUrl !== undefined) {
    var url = optionalString_(body.profileImageUrl, 500);
    if (url && !/^https?:\/\//i.test(url)) throw nwgError_("VALIDATION_ERROR", "Profile image URL must start with http:// or https://.", { field: "profileImageUrl" });
    row["Profile Image URL"] = url;
  }
  if (body.notes !== undefined) row.Notes = optionalString_(body.notes, 2000);
  if (body.whatsappConsent !== undefined) {
    var consent = requireBool_(body.whatsappConsent, "WhatsApp consent");
    row["WhatsApp Consent"] = consent ? "Yes" : "No";
    row["Consent Date"] = consent ? dateValue_(body.consentDate) || todayDate_() : null;
  }
  if (body.memberId !== undefined && optionalString_(body.memberId, 40) && String(body.memberId).trim() !== memberId) {
    var nextId = requireString_(body.memberId, "Member ID", { maxLength: 40 });
    assertMemberIdUnique_(nextId, row.__row);
    row["Member ID"] = nextId;
    rebindMemberIdEverywhere_(memberId, nextId);
  }
  row["Updated At"] = now;
  updateObject_("Members", row);
  logAuditInternal_(auth.admin, "update_member", "Members", row["Member ID"], before, publicMember_(row, settings), "Success", {});
  return { member: publicMember_(findMemberRow_(row["Member ID"]), settings) };
}

function rebindMemberIdEverywhere_(oldId, newId) {
  var names = ["Memberships", "Invoices", "Payments", "Reminder Log"];
  for (var n = 0; n < names.length; n++) {
    var table = readTable_(names[n]);
    for (var i = 0; i < table.objects.length; i++) {
      var row = table.objects[i];
      if (String(row["Member ID"] || "").trim() !== String(oldId).trim()) continue;
      row["Member ID"] = newId;
      updateObject_(names[n], row);
    }
  }
}

function deleteMemberInternal_(auth, body) {
  var memberId = requireString_(body.memberId, "Member ID", { maxLength: 40 });
  var row = getMemberRowOrThrow_(memberId);
  if (row["Deleted At"]) return { member: publicMember_(row, readSettings_().values), alreadyDeleted: true };
  var before = publicMember_(row, readSettings_().values);
  var now = new Date();
  row["Deleted At"] = now;
  row.Status = "Deleted";
  row["Updated At"] = now;
  updateObject_("Members", row);
  logAuditInternal_(auth.admin, "delete_member", "Members", memberId, before, { status: "Deleted" }, "Success", {});
  return { member: publicMember_(row, readSettings_().values) };
}

function restoreMemberInternal_(auth, body) {
  var memberId = requireString_(body.memberId, "Member ID", { maxLength: 40 });
  var row = getMemberRowOrThrow_(memberId);
  if (!row["Deleted At"]) return { member: publicMember_(row, readSettings_().values), alreadyActive: true };
  row["Deleted At"] = null;
  row["Updated At"] = new Date();
  var memberships = readTable_("Memberships").objects.filter(function (m) { return String(m["Member ID"]).trim() === memberId; });
  var summary = summarizeMemberMemberships_(memberships);
  row.Status = memberships.length ? summary.status : "Inactive";
  updateObject_("Members", row);
  logAuditInternal_(auth.admin, "restore_member", "Members", memberId, "", { status: row.Status }, "Success", {});
  return { member: publicMember_(row, readSettings_().values) };
}

/** Small immutable merge helper used by the combined Add Member flow. */
function assignInto_(target, source) {
  for (var k in source) {
    if (Object.prototype.hasOwnProperty.call(source, k)) target[k] = source[k];
  }
  return target;
}
