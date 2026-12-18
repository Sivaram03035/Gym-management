/**
 * Membership lifecycle.
 *
 * Rules enforced here:
 *  - A membership period is always a new row. Nothing is overwritten.
 *  - Renewal and extension link back through Previous Membership ID.
 *  - Duplicate renewals/extensions of the same period are rejected.
 *  - The invoice and any payment are created from the same validated amounts.
 */

function publicMembership_(row, extras) {
  extras = extras || {};
  return {
    id: row.ID || "",
    membershipId: row["Membership ID"] || "",
    memberId: row["Member ID"] || "",
    memberName: extras.memberName || "",
    plan: row.Plan || "",
    type: row.Type || "New",
    durationDays: Number(row["Duration (Days)"]) || 0,
    startDate: dateValueIso_(row["Start Date"]),
    endDate: dateValueIso_(row["End Date"]),
    planPrice: round2_(safeNumber_(row["Plan Price"])),
    discount: round2_(safeNumber_(row.Discount)),
    netAmount: round2_(safeNumber_(row["Net Amount"])),
    status: row.Status || "Active",
    previousMembershipId: row["Previous Membership ID"] || "",
    notes: row.Notes || "",
    createdAt: isoDateTime_(row["Created At"]),
    cancelledAt: isoDateTime_(row["Cancelled At"]),
    cancellationReason: row["Cancellation Reason"] || "",
    invoiceNumber: extras.invoiceNumber || "",
    invoiceBalance: extras.invoiceBalance === undefined ? null : extras.invoiceBalance,
    daysRemaining: dateValueIso_(row["End Date"]) ? diffDays_(dateValue_(row["End Date"]), todayDate_()) : null,
  };
}

function getMembershipsInternal_(auth, body) {
  var table = readTable_("Memberships");
  var members = readTable_("Members").objects;
  var memberNames = {};
  members.forEach(function (m) { memberNames[String(m["Member ID"] || "").trim()] = m["Full Name"] || ""; });
  var invoices = readTable_("Invoices").objects;
  var invoiceByMembership = {};
  invoices.forEach(function (i) {
    var key = String(i["Membership ID"] || "").trim();
    if (!key) return;
    if (!invoiceByMembership[key]) invoiceByMembership[key] = [];
    invoiceByMembership[key].push(i);
  });

  var search = optionalString_(body.search, 120).toLowerCase();
  var status = optionalString_(body.status, 20);
  var plan = optionalString_(body.plan, 80);
  var type = optionalString_(body.type, 20);
  var memberId = optionalString_(body.memberId, 40);
  var from = dateValueIso_(body.from);
  var to = dateValueIso_(body.to);

  var items = table.objects.filter(function (row) {
    if (status && String(row.Status || "") !== status) return false;
    if (plan && String(row.Plan || "") !== plan) return false;
    if (type && String(row.Type || "") !== type) return false;
    if (memberId && String(row["Member ID"] || "").trim() !== memberId) return false;
    var start = dateValueIso_(row["Start Date"]);
    if (from && start < from) return false;
    if (to && start > to) return false;
    if (search) {
      var haystack = [
        row["Membership ID"],
        row["Member ID"],
        memberNames[String(row["Member ID"] || "").trim()],
        row.Plan,
      ].join(" ").toLowerCase();
      if (haystack.indexOf(search) === -1) return false;
    }
    return true;
  });

  items.sort(function (a, b) {
    var cmp = compareIsoDates_(b["Start Date"], a["Start Date"]);
    if (cmp !== 0) return cmp;
    return String(b["Membership ID"]).localeCompare(String(a["Membership ID"]), undefined, { numeric: true });
  });

  var mapped = items.map(function (row) {
    var invList = invoiceByMembership[String(row["Membership ID"] || "").trim()] || [];
    var inv = invList[0];
    return publicMembership_(row, {
      memberName: memberNames[String(row["Member ID"] || "").trim()] || "",
      invoiceNumber: inv ? inv["Invoice Number"] : "",
      invoiceBalance: inv ? round2_(safeNumber_(inv.Balance)) : null,
    });
  });

  var all = table.objects;
  var today = todayIso_();
  return {
    items: paginate_(mapped, body.page, body.pageSize || 25).items,
    pagination: (function () {
      var p = paginate_(mapped, body.page, body.pageSize || 25);
      return { page: p.page, pageSize: p.pageSize, total: p.total, totalPages: p.totalPages };
    })(),
    summary: {
      total: all.length,
      active: all.filter(function (r) { return String(r.Status) === "Active"; }).length,
      expired: all.filter(function (r) { return String(r.Status) === "Expired"; }).length,
      cancelled: all.filter(function (r) { return String(r.Status) === "Cancelled"; }).length,
      startingSoon: all.filter(function (r) {
        var start = dateValueIso_(r["Start Date"]);
        return start && start > today && compareIsoDates_(start, today) >= 0 && diffDays_(dateValue_(start), todayDate_()) <= 7 && String(r.Status) !== "Cancelled";
      }).length,
      netRevenue: round2_(sum_(all.filter(function (r) { return String(r.Status) !== "Cancelled"; }), function (r) { return r["Net Amount"]; })),
    },
    plans: uniqueStrings_(all.map(function (r) { return r.Plan; })).sort(),
    types: NWG_MEMBERSHIP_TYPES,
  };
}

function getMembershipByIdInternal_(auth, body) {
  var membershipId = requireString_(body.membershipId, "Membership ID", { maxLength: 60 });
  var row = findObjectBy_(readTable_("Memberships"), "Membership ID", membershipId);
  if (!row) throw nwgError_("NOT_FOUND", "Membership " + membershipId + " was not found.");
  var settings = readSettings_().values;
  var member = findMemberRow_(row["Member ID"]);
  var invoice = findObjectBy_(readTable_("Invoices"), "Membership ID", membershipId);
  var payments = invoice
    ? readTable_("Payments").objects.filter(function (p) { return String(p["Invoice Number"]) === String(invoice["Invoice Number"]); })
    : [];
  var chain = [];
  var current = row;
  var guard = 0;
  while (current && guard < 50) {
    chain.push(publicMembership_(current));
    current = current["Previous Membership ID"]
      ? findObjectBy_(readTable_("Memberships"), "Membership ID", current["Previous Membership ID"])
      : null;
    guard++;
  }
  return {
    membership: publicMembership_(row, { memberName: member ? member["Full Name"] : "" }),
    member: member ? publicMember_(member, settings) : null,
    invoice: invoice ? publicInvoice_(invoice, { memberName: member ? member["Full Name"] : "", payments: payments.map(function (p) { return publicPayment_(p); }) }) : null,
    payments: payments.map(function (p) { return publicPayment_(p); }),
    history: chain.reverse(),
  };
}

/** Resolves plan, duration and amounts for a membership request. */
function resolveMembershipTerms_(body, settings, previous) {
  var plan = getPlanByNameOrId_(body.planId || body.plan || body.planName || (previous ? previous.Plan : ""));
  var planDuration = Number(plan["Duration (Days)"]) || 0;
  var requestedDuration = body.durationDays === undefined || body.durationDays === null || String(body.durationDays).trim() === ""
    ? null
    : requireInt_(body.durationDays, "Duration", { min: 1, max: 3650 });
  var duration;
  if (planDuration > 0) {
    if (requestedDuration !== null && requestedDuration !== planDuration) {
      throw nwgError_(
        "VALIDATION_ERROR",
        "The plan \"" + plan["Plan Name"] + "\" is fixed at " + planDuration + " days. Choose the Custom plan for a different duration.",
        { field: "durationDays" }
      );
    }
    duration = planDuration;
  } else {
    if (!requestedDuration) {
      throw nwgError_("VALIDATION_ERROR", "Enter the number of days for this custom membership.", { field: "durationDays" });
    }
    duration = requestedDuration;
  }

  var planPrice = round2_(safeNumber_(plan.Price));
  if (body.planPrice !== undefined && body.planPrice !== null && String(body.planPrice).trim() !== "") {
    planPrice = money_(body.planPrice, "Membership price", { min: 0, max: 10000000 });
  }
  var discount = money_(body.discount === undefined ? 0 : body.discount, "Discount", { min: 0, max: planPrice });
  var taxPercent = body.taxPercent === undefined
    ? Number(settingValue_(settings, "default_tax_percent", 0))
    : money_(body.taxPercent, "Tax percent", { min: 0, max: 100 });
  var tax = body.tax !== undefined ? money_(body.tax, "Tax", { min: 0 }) : taxFromPercent_(planPrice, discount, taxPercent);
  return {
    plan: plan,
    planName: plan["Plan Name"],
    durationDays: duration,
    planPrice: planPrice,
    discount: discount,
    netAmount: round2_(planPrice - discount),
    taxPercent: taxPercent,
    tax: tax,
  };
}

function findLatestMembershipForMember_(memberId) {
  var rows = readTable_("Memberships").objects.filter(function (m) {
    return String(m["Member ID"] || "").trim() === String(memberId).trim() && String(m.Status) !== "Cancelled";
  });
  if (!rows.length) return null;
  rows.sort(function (a, b) {
    var cmp = compareIsoDates_(b["End Date"], a["End Date"]);
    if (cmp !== 0) return cmp;
    return compareIsoDates_(b["Start Date"], a["Start Date"]);
  });
  return rows[0];
}

function membershipOverlaps_(memberId, startDate, endDate, options) {
  options = options || {};
  var rows = readTable_("Memberships").objects.filter(function (m) {
    if (String(m["Member ID"] || "").trim() !== String(memberId).trim()) return false;
    if (String(m.Status) === "Cancelled") return false;
    if (options.ignoreMembershipId && String(m["Membership ID"]) === String(options.ignoreMembershipId)) return false;
    return true;
  });
  var start = dateOnly_(startDate);
  var end = dateOnly_(endDate);
  for (var i = 0; i < rows.length; i++) {
    var s = dateValueIso_(rows[i]["Start Date"]);
    var e = dateValueIso_(rows[i]["End Date"]);
    if (!s || !e) continue;
    if (start <= e && end >= s) return rows[i];
  }
  return null;
}

function assertRenewalNotDuplicate_(previousMembershipId) {
  var existing = readTable_("Memberships").objects.filter(function (m) {
    return String(m["Previous Membership ID"] || "").trim() === String(previousMembershipId).trim()
      && String(m.Status) !== "Cancelled"
      && (String(m.Type) === "Renewal" || String(m.Type) === "Extension");
  });
  if (existing.length) {
    var e = existing.sort(function (a, b) { return compareIsoDates_(b["Start Date"], a["Start Date"]); })[0];
    throw nwgError_(
      "CONFLICT",
      "Membership " + previousMembershipId + " has already been continued by " + e["Membership ID"] + " (" + e.Type + " starting " + dateValueIso_(e["Start Date"]) + "). Reload the member instead of submitting again.",
      { existingMembershipId: e["Membership ID"] }
    );
  }
}

function createMembershipInternal_(auth, body, options) {
  options = options || {};
  var settings = readSettings_().values;
  var memberId = requireString_(body.memberId, "Member ID", { maxLength: 40 });
  var member = findMemberRow_(memberId);
  if (!member) throw nwgError_("NOT_FOUND", "Member " + memberId + " was not found.", { field: "memberId" });
  if (member["Deleted At"]) throw nwgError_("CONFLICT", "This member is deleted. Restore the member before adding a membership.");

  var terms = resolveMembershipTerms_(body, settings, null);
  var startDate = dateValue_(body.startDate) || todayDate_();
  var endDate = addDays_(startDate, terms.durationDays - 1);
  var overlap = membershipOverlaps_(memberId, startDate, endDate);
  if (overlap) {
    throw nwgError_(
      "CONFLICT",
      "This period overlaps the existing membership " + overlap["Membership ID"] + " (" + dateValueIso_(overlap["Start Date"]) + " to " + dateValueIso_(overlap["End Date"]) + "). Use Renew to continue from it, or choose a start date after it ends.",
      { existingMembershipId: overlap["Membership ID"] }
    );
  }

  var now = new Date();
  var membershipId = generateMembershipId_();
  var membership = {
    ID: generateTechId_("ms"),
    "Membership ID": membershipId,
    "Member ID": memberId,
    Plan: terms.planName,
    Type: "New",
    "Duration (Days)": terms.durationDays,
    "Start Date": startDate,
    "End Date": endDate,
    "Plan Price": terms.planPrice,
    Discount: terms.discount,
    "Net Amount": terms.netAmount,
    Status: "Active",
    "Previous Membership ID": "",
    Notes: optionalString_(body.notes, 1000),
    "Created At": now,
    "Cancelled At": null,
    "Cancellation Reason": "",
  };
  membership.Status = deriveMembershipStatus_(membership);
  appendObject_("Memberships", membership);

  var invoiceResult = createInvoiceInternal_(auth, {
    invoiceDate: body.invoiceDate || startDate,
    memberId: memberId,
    membershipId: membershipId,
    subtotal: terms.planPrice,
    discount: terms.discount,
    tax: terms.tax,
    notes: "Membership " + membershipId + " — " + terms.planName + " (" + dateOnly_(startDate) + " to " + dateOnly_(endDate) + ")",
  }, { skipAudit: options.skipOwnAudit });

  var payment = null;
  if (body.payment && isPlainObject_(body.payment)) {
    payment = maybeCreateInitialPayment_(auth, invoiceResult.invoice, body.payment, {});
  } else if (body.amountPaid !== undefined && body.amountPaid !== null && String(body.amountPaid).trim() !== "" && Number(body.amountPaid) > 0) {
    payment = maybeCreateInitialPayment_(auth, invoiceResult.invoice, {
      amount: body.amountPaid,
      method: body.paymentMethod || "Cash",
      reference: body.transactionReference || "",
      paymentDate: body.paymentDate,
      notes: body.paymentNotes,
    }, {});
  }

  refreshMemberFromMemberships_(memberId);
  if (!options.skipOwnAudit) {
    logAuditInternal_(auth.admin, "create_membership", "Memberships", membershipId, "", publicMembership_(membership), "Success", {
      invoiceNumber: invoiceResult.invoice["Invoice Number"],
      paymentId: payment ? payment["Payment ID"] : "",
    });
  }
  return {
    membership: publicMembership_(findObjectBy_(readTable_("Memberships"), "Membership ID", membershipId)),
    invoice: publicInvoice_(findObjectBy_(readTable_("Invoices"), "Invoice Number", invoiceResult.invoice["Invoice Number"])),
    payment: payment ? publicPayment_(payment) : null,
  };
}

function renewMembershipInternal_(auth, body) {
  var settings = readSettings_().values;
  var memberId = requireString_(body.memberId, "Member ID", { maxLength: 40 });
  var member = findMemberRow_(memberId);
  if (!member) throw nwgError_("NOT_FOUND", "Member " + memberId + " was not found.");
  if (member["Deleted At"]) throw nwgError_("CONFLICT", "This member is deleted. Restore the member before renewing.");

  var previous = body.previousMembershipId
    ? findObjectBy_(readTable_("Memberships"), "Membership ID", requireString_(body.previousMembershipId, "Previous membership ID", { maxLength: 60 }))
    : findLatestMembershipForMember_(memberId);
  if (!previous) {
    throw nwgError_("VALIDATION_ERROR", "This member has no membership to renew. Create a new membership instead.");
  }
  if (String(previous["Member ID"]).trim() !== memberId) {
    throw nwgError_("VALIDATION_ERROR", "The previous membership belongs to a different member.");
  }
  if (String(previous.Status) === "Cancelled") {
    throw nwgError_("CONFLICT", "A cancelled membership cannot be renewed. Create a new membership instead.");
  }
  if (compareIsoDates_(previous["Start Date"], todayIso_()) > 0) {
    throw nwgError_(
      "CONFLICT",
      "Membership " + previous["Membership ID"] + " starts on " + dateValueIso_(previous["Start Date"]) +
        " and has not begun yet, so it is already a renewal in advance. Extend it instead of renewing again.",
      { existingMembershipId: previous["Membership ID"] }
    );
  }
  assertRenewalNotDuplicate_(previous["Membership ID"]);

  var today = todayDate_();
  var scheduled = readTable_("Memberships").objects.filter(function (m) {
    return String(m["Member ID"] || "").trim() === memberId
      && String(m.Status) !== "Cancelled"
      && String(m["Membership ID"] || "").trim() !== String(previous["Membership ID"] || "").trim()
      && compareIsoDates_(m["Start Date"], todayIso_()) > 0;
  });
  if (scheduled.length) {
    var next = scheduled.sort(function (a, b) { return compareIsoDates_(a["Start Date"], b["Start Date"]); })[0];
    throw nwgError_(
      "CONFLICT",
      "This member already has a future membership (" + next["Membership ID"] + " starting " + dateValueIso_(next["Start Date"]) +
        "). Extend that membership or wait until it begins before renewing again.",
      { existingMembershipId: next["Membership ID"] }
    );
  }

  var prevEnd = dateValue_(previous["End Date"]);
  var defaultStart = prevEnd && compareIsoDates_(prevEnd, today) >= 0 ? addDays_(prevEnd, 1) : today;
  var startDate = dateValue_(body.startDate) || defaultStart;
  if (prevEnd && dateOnly_(startDate) <= dateOnly_(prevEnd)) {
    throw nwgError_(
      "VALIDATION_ERROR",
      "The renewal must start after the previous membership ends on " + dateOnly_(prevEnd) + ".",
      { field: "startDate" }
    );
  }

  var planRef = body.planId || body.plan || body.planName || previous.Plan;
  var terms = resolveMembershipTerms_(assignInto_(cloneJson_(body), { planId: planRef }), settings, previous);
  var endDate = addDays_(startDate, terms.durationDays - 1);
  var overlap = membershipOverlaps_(memberId, startDate, endDate);
  if (overlap) {
    throw nwgError_(
      "CONFLICT",
      "The renewal period overlaps membership " + overlap["Membership ID"] + ". Adjust the start date or renew the latest period.",
      { existingMembershipId: overlap["Membership ID"] }
    );
  }

  var now = new Date();
  var membershipId = generateMembershipId_();
  var membership = {
    ID: generateTechId_("ms"),
    "Membership ID": membershipId,
    "Member ID": memberId,
    Plan: terms.planName,
    Type: "Renewal",
    "Duration (Days)": terms.durationDays,
    "Start Date": startDate,
    "End Date": endDate,
    "Plan Price": terms.planPrice,
    Discount: terms.discount,
    "Net Amount": terms.netAmount,
    Status: "Active",
    "Previous Membership ID": previous["Membership ID"],
    Notes: optionalString_(body.notes, 1000),
    "Created At": now,
    "Cancelled At": null,
    "Cancellation Reason": "",
  };
  membership.Status = deriveMembershipStatus_(membership);
  appendObject_("Memberships", membership);

  var invoiceResult = createInvoiceInternal_(auth, {
    invoiceDate: body.invoiceDate || today,
    memberId: memberId,
    membershipId: membershipId,
    subtotal: terms.planPrice,
    discount: terms.discount,
    tax: terms.tax,
    notes: "Renewal " + membershipId + " — " + terms.planName + " (" + dateOnly_(startDate) + " to " + dateOnly_(endDate) + ")",
  }, {});

  var payment = null;
  if (body.payment && isPlainObject_(body.payment)) {
    payment = maybeCreateInitialPayment_(auth, invoiceResult.invoice, body.payment, {});
  } else if (body.amountPaid !== undefined && body.amountPaid !== null && String(body.amountPaid).trim() !== "" && Number(body.amountPaid) > 0) {
    payment = maybeCreateInitialPayment_(auth, invoiceResult.invoice, {
      amount: body.amountPaid,
      method: body.paymentMethod || "Cash",
      reference: body.transactionReference || "",
      paymentDate: body.paymentDate,
      notes: body.paymentNotes,
    }, {});
  }

  refreshMemberFromMemberships_(memberId);
  logAuditInternal_(auth.admin, "renew_membership", "Memberships", membershipId, { previous: previous["Membership ID"] }, publicMembership_(membership), "Success", {
    invoiceNumber: invoiceResult.invoice["Invoice Number"],
    paymentId: payment ? payment["Payment ID"] : "",
  });
  return {
    membership: publicMembership_(findObjectBy_(readTable_("Memberships"), "Membership ID", membershipId)),
    invoice: publicInvoice_(findObjectBy_(readTable_("Invoices"), "Invoice Number", invoiceResult.invoice["Invoice Number"])),
    payment: payment ? publicPayment_(payment) : null,
    previousMembershipId: previous["Membership ID"],
  };
}

function extendMembershipInternal_(auth, body) {
  var settings = readSettings_().values;
  var membershipId = requireString_(body.membershipId, "Membership ID", { maxLength: 60 });
  var original = findObjectBy_(readTable_("Memberships"), "Membership ID", membershipId);
  if (!original) throw nwgError_("NOT_FOUND", "Membership " + membershipId + " was not found.");
  if (String(original.Status) === "Cancelled") throw nwgError_("CONFLICT", "A cancelled membership cannot be extended.");
  assertRenewalNotDuplicate_(membershipId);

  var memberId = String(original["Member ID"]).trim();
  var days = requireInt_(body.days || body.durationDays, "Extension days", { min: 1, max: 3650 });
  var startDate = addDays_(dateValue_(original["End Date"]), 1);
  var endDate = addDays_(startDate, days - 1);
  var plan = getPlanByNameOrId_(original.Plan);
  var price;
  if (body.planPrice !== undefined && body.planPrice !== null && String(body.planPrice).trim() !== "") {
    price = money_(body.planPrice, "Extension price", { min: 0, max: 10000000 });
  } else {
    var planPrice = round2_(safeNumber_(plan.Price));
    var planDays = Number(plan["Duration (Days)"]) || 0;
    price = planPrice > 0 && planDays > 0 ? round2_((planPrice / planDays) * days) : 0;
  }
  var discount = money_(body.discount === undefined ? 0 : body.discount, "Discount", { min: 0, max: price });
  var taxPercent = body.taxPercent === undefined ? Number(settingValue_(settings, "default_tax_percent", 0)) : money_(body.taxPercent, "Tax percent", { min: 0, max: 100 });
  var tax = body.tax !== undefined ? money_(body.tax, "Tax", { min: 0 }) : taxFromPercent_(price, discount, taxPercent);

  var overlap = membershipOverlaps_(memberId, startDate, endDate, { ignoreMembershipId: membershipId });
  if (overlap) {
    throw nwgError_("CONFLICT", "The extension overlaps membership " + overlap["Membership ID"] + ".", { existingMembershipId: overlap["Membership ID"] });
  }

  var now = new Date();
  var newId = generateMembershipId_();
  var extension = {
    ID: generateTechId_("ms"),
    "Membership ID": newId,
    "Member ID": memberId,
    Plan: original.Plan,
    Type: "Extension",
    "Duration (Days)": days,
    "Start Date": startDate,
    "End Date": endDate,
    "Plan Price": price,
    Discount: discount,
    "Net Amount": round2_(price - discount),
    Status: deriveMembershipStatus_({ "End Date": endDate, Status: "Active" }),
    "Previous Membership ID": membershipId,
    Notes: optionalString_(body.notes, 1000) || ("Extended " + days + " day(s) from " + dateOnly_(startDate)),
    "Created At": now,
    "Cancelled At": null,
    "Cancellation Reason": "",
  };
  appendObject_("Memberships", extension);

  var invoiceResult = createInvoiceInternal_(auth, {
    invoiceDate: body.invoiceDate || todayDate_(),
    memberId: memberId,
    membershipId: newId,
    subtotal: price,
    discount: discount,
    tax: tax,
    notes: "Extension " + newId + " — " + original.Plan + " (+" + days + " days)",
  }, {});

  var payment = null;
  if (body.payment && isPlainObject_(body.payment)) {
    payment = maybeCreateInitialPayment_(auth, invoiceResult.invoice, body.payment, {});
  } else if (body.amountPaid !== undefined && body.amountPaid !== null && String(body.amountPaid).trim() !== "" && Number(body.amountPaid) > 0) {
    payment = maybeCreateInitialPayment_(auth, invoiceResult.invoice, {
      amount: body.amountPaid,
      method: body.paymentMethod || "Cash",
      reference: body.transactionReference || "",
      paymentDate: body.paymentDate,
    }, {});
  }

  refreshMemberFromMemberships_(memberId);
  logAuditInternal_(auth.admin, "extend_membership", "Memberships", newId, { previous: membershipId }, publicMembership_(extension), "Success", {
    invoiceNumber: invoiceResult.invoice["Invoice Number"],
  });
  return {
    membership: publicMembership_(findObjectBy_(readTable_("Memberships"), "Membership ID", newId)),
    invoice: publicInvoice_(findObjectBy_(readTable_("Invoices"), "Invoice Number", invoiceResult.invoice["Invoice Number"])),
    payment: payment ? publicPayment_(payment) : null,
  };
}

function cancelMembershipInternal_(auth, body) {
  var membershipId = requireString_(body.membershipId, "Membership ID", { maxLength: 60 });
  var row = findObjectBy_(readTable_("Memberships"), "Membership ID", membershipId);
  if (!row) throw nwgError_("NOT_FOUND", "Membership " + membershipId + " was not found.");
  if (String(row.Status) === "Cancelled") {
    throw nwgError_("CONFLICT", "This membership is already cancelled.");
  }
  var reason = requireString_(body.reason, "Cancellation reason", { minLength: 3, maxLength: 500 });
  var before = publicMembership_(row);
  row.Status = "Cancelled";
  row["Cancelled At"] = new Date();
  row["Cancellation Reason"] = reason;
  updateObject_("Memberships", row);
  refreshMemberFromMemberships_(String(row["Member ID"]).trim());
  logAuditInternal_(auth.admin, "cancel_membership", "Memberships", membershipId, before, publicMembership_(row), "Success", { reason: reason });
  return { membership: publicMembership_(row) };
}

function refreshMemberFromMemberships_(memberId) {
  var memberships = readTable_("Memberships").objects.filter(function (m) {
    return String(m["Member ID"] || "").trim() === String(memberId).trim();
  });
  var members = readTable_("Members");
  var member = findObjectBy_(members, "Member ID", memberId);
  if (!member) return null;
  var summary = summarizeMemberMemberships_(memberships);
  member["Current Plan"] = memberships.length ? summary.currentPlan : member["Current Plan"] || "";
  member["Membership Start"] = summary.startDate;
  member["Expiry Date"] = summary.expiryDate;
  member.Status = summary.status;
  member["Updated At"] = new Date();
  updateObject_("Members", member);
  return member;
}
