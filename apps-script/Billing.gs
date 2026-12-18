/**
 * Invoices and payments.
 *
 * Money flow: invoice subtotal − discount + tax = total. Payments reduce the
 * balance. The backend is the only place totals, statuses and balances are
 * calculated; the client never decides a final amount.
 */

function publicInvoice_(row, extras) {
  extras = extras || {};
  return {
    id: row.ID || "",
    invoiceNumber: row["Invoice Number"] || "",
    invoiceDate: dateValueIso_(row["Invoice Date"]),
    memberId: row["Member ID"] || "",
    memberName: extras.memberName || "",
    membershipId: row["Membership ID"] || "",
    plan: extras.plan || "",
    subtotal: round2_(safeNumber_(row.Subtotal)),
    discount: round2_(safeNumber_(row.Discount)),
    tax: round2_(safeNumber_(row.Tax)),
    total: round2_(safeNumber_(row.Total)),
    paidAmount: round2_(safeNumber_(row["Paid Amount"])),
    balance: round2_(safeNumber_(row.Balance)),
    paymentStatus: row["Payment Status"] || "Unpaid",
    notes: row.Notes || "",
    createdAt: isoDateTime_(row["Created At"]),
    payments: extras.payments || null,
  };
}

function publicPayment_(row, extras) {
  extras = extras || {};
  return {
    id: row.ID || "",
    paymentId: row["Payment ID"] || "",
    invoiceNumber: row["Invoice Number"] || "",
    memberId: row["Member ID"] || "",
    memberName: extras.memberName || "",
    paymentDate: dateValueIso_(row["Payment Date"]),
    amount: round2_(safeNumber_(row.Amount)),
    method: row["Payment Method"] || "",
    reference: row["Transaction Reference"] || "",
    receivedBy: row["Received By"] || "",
    notes: row.Notes || "",
    createdAt: isoDateTime_(row["Created At"]),
    invoiceTotal: extras.invoiceTotal === undefined ? null : extras.invoiceTotal,
    invoiceBalance: extras.invoiceBalance === undefined ? null : extras.invoiceBalance,
  };
}

function computeInvoiceTotals_(subtotal, discount, tax) {
  var s = round2_(subtotal);
  var d = round2_(discount);
  var t = round2_(tax);
  if (d < 0) throw nwgError_("VALIDATION_ERROR", "Discount cannot be negative.", { field: "discount" });
  if (d > s) throw nwgError_("VALIDATION_ERROR", "Discount cannot be more than the subtotal.", { field: "discount" });
  if (t < 0) throw nwgError_("VALIDATION_ERROR", "Tax cannot be negative.", { field: "tax" });
  var total = round2_(s - d + t);
  return { subtotal: s, discount: d, tax: t, total: total };
}

function taxFromPercent_(subtotal, discount, percent) {
  var taxable = Math.max(0, round2_(subtotal) - round2_(discount));
  var p = Math.max(0, Math.min(100, Number(percent) || 0));
  return round2_((taxable * p) / 100);
}

function paymentsByInvoice_(payments) {
  var out = {};
  for (var i = 0; i < payments.length; i++) {
    var key = String(payments[i]["Invoice Number"] || "").trim().toLowerCase();
    if (!key) continue;
    if (!out[key]) out[key] = 0;
    out[key] = round2_(out[key] + safeNumber_(payments[i].Amount));
  }
  return out;
}

function invoiceStatusFor_(total, paid) {
  var balance = round2_(total - paid);
  if (total <= 0) return "Paid";
  if (balance <= 0.004) return "Paid";
  if (paid > 0) return "Partial";
  return "Unpaid";
}

/**
 * Recalculates one invoice from its payments and writes it if anything changed.
 * This is the single source of truth for paid/balance/status.
 */
function recalcInvoiceRow_(invoice) {
  var payments = readTable_("Payments").objects.filter(function (p) {
    return String(p["Invoice Number"] || "").trim().toLowerCase() === String(invoice["Invoice Number"] || "").trim().toLowerCase();
  });
  var paid = round2_(sum_(payments, function (p) { return p.Amount; }));
  var totals = computeInvoiceTotals_(invoice.Subtotal, invoice.Discount, invoice.Tax);
  invoice.Total = totals.total;
  invoice["Paid Amount"] = paid;
  invoice.Balance = round2_(Math.max(0, totals.total - paid));
  invoice["Payment Status"] = invoiceStatusFor_(totals.total, paid);
  if (!invoice.ID) invoice.ID = generateTechId_("inv");
  if (!invoice["Created At"]) invoice["Created At"] = new Date();
  updateObject_("Invoices", invoice);
  return invoice;
}

function recalcAllInvoices_() {
  var invoices = readTable_("Invoices");
  var payments = readTable_("Payments").objects;
  var paidMap = paymentsByInvoice_(payments);
  var changed = 0;
  for (var i = 0; i < invoices.objects.length; i++) {
    var invoice = invoices.objects[i];
    var key = String(invoice["Invoice Number"] || "").trim().toLowerCase();
    var paid = round2_(paidMap[key] || 0);
    var totals = computeInvoiceTotals_(invoice.Subtotal, invoice.Discount, invoice.Tax);
    var before = [invoice.Total, invoice["Paid Amount"], invoice.Balance, invoice["Payment Status"]].join("|");
    invoice.Total = totals.total;
    invoice["Paid Amount"] = paid;
    invoice.Balance = round2_(Math.max(0, totals.total - paid));
    invoice["Payment Status"] = invoiceStatusFor_(totals.total, paid);
    var after = [invoice.Total, invoice["Paid Amount"], invoice.Balance, invoice["Payment Status"]].join("|");
    if (before !== after) {
      updateObject_("Invoices", invoice);
      changed++;
    }
  }
  return { checked: invoices.objects.length, updated: changed };
}

function getInvoicesInternal_(auth, body) {
  var table = readTable_("Invoices");
  var members = readTable_("Members").objects;
  var memberNames = {};
  members.forEach(function (m) { memberNames[String(m["Member ID"] || "").trim()] = m["Full Name"] || ""; });
  var memberships = readTable_("Memberships").objects;
  var plansById = {};
  memberships.forEach(function (m) { plansById[String(m["Membership ID"] || "").trim()] = m.Plan || ""; });

  var search = optionalString_(body.search, 120).toLowerCase();
  var status = optionalString_(body.paymentStatus, 20);
  var memberId = optionalString_(body.memberId, 40);
  var from = dateValueIso_(body.from);
  var to = dateValueIso_(body.to);
  var outstandingOnly = parseBool_(body.outstandingOnly, false);

  var items = table.objects.filter(function (row) {
    if (status && String(row["Payment Status"] || "") !== status) return false;
    if (memberId && String(row["Member ID"] || "").trim() !== memberId) return false;
    if (outstandingOnly && safeNumber_(row.Balance) <= 0) return false;
    var date = dateValueIso_(row["Invoice Date"]);
    if (from && date < from) return false;
    if (to && date > to) return false;
    if (search) {
      var haystack = [
        row["Invoice Number"],
        row["Member ID"],
        memberNames[String(row["Member ID"] || "").trim()],
        row["Membership ID"],
      ].join(" ").toLowerCase();
      if (haystack.indexOf(search) === -1) return false;
    }
    return true;
  });

  items.sort(function (a, b) {
    return String(b["Invoice Number"]).localeCompare(String(a["Invoice Number"]), undefined, { numeric: true });
  });
  var mapped = items.map(function (row) {
    return publicInvoice_(row, {
      memberName: memberNames[String(row["Member ID"] || "").trim()] || "",
      plan: plansById[String(row["Membership ID"] || "").trim()] || "",
    });
  });

  var summary = {
    count: mapped.length,
    billed: round2_(sum_(mapped, function (i) { return i.total; })),
    collected: round2_(sum_(mapped, function (i) { return i.paidAmount; })),
    outstanding: round2_(sum_(mapped, function (i) { return i.balance; })),
    unpaid: mapped.filter(function (i) { return i.paymentStatus === "Unpaid"; }).length,
    partial: mapped.filter(function (i) { return i.paymentStatus === "Partial"; }).length,
    paid: mapped.filter(function (i) { return i.paymentStatus === "Paid"; }).length,
  };

  var paged = paginate_(mapped, body.page, body.pageSize || 25);
  return {
    items: paged.items,
    pagination: { page: paged.page, pageSize: paged.pageSize, total: paged.total, totalPages: paged.totalPages },
    summary: summary,
    members: members
      .filter(function (m) { return !m["Deleted At"]; })
      .map(function (m) { return { memberId: m["Member ID"], fullName: m["Full Name"] }; })
      .sort(function (a, b) { return String(a.fullName).localeCompare(String(b.fullName)); }),
  };
}

function getInvoiceByIdInternal_(auth, body) {
  var invoiceNumber = requireString_(body.invoiceNumber || body.invoiceId, "Invoice number", { maxLength: 60 });
  var invoice = findObjectBy_(readTable_("Invoices"), "Invoice Number", invoiceNumber);
  if (!invoice) throw nwgError_("NOT_FOUND", "Invoice " + invoiceNumber + " was not found.");
  var settings = readSettings_().values;
  var member = findMemberRow_(invoice["Member ID"]);
  var payments = readTable_("Payments").objects.filter(function (p) {
    return String(p["Invoice Number"] || "").trim().toLowerCase() === String(invoice["Invoice Number"] || "").trim().toLowerCase();
  });
  payments.sort(function (a, b) { return compareIsoDates_(b["Payment Date"], a["Payment Date"]); });
  var membership = invoice["Membership ID"]
    ? findObjectBy_(readTable_("Memberships"), "Membership ID", invoice["Membership ID"])
    : null;
  return {
    invoice: publicInvoice_(invoice, {
      memberName: member ? member["Full Name"] : "",
      plan: membership ? membership.Plan : "",
      payments: payments.map(function (p) {
        return publicPayment_(p, { memberName: member ? member["Full Name"] : "" });
      }),
    }),
    member: member ? publicMember_(member, settings) : null,
    membership: membership ? publicMembership_(membership) : null,
    business: publicSettings_(settings),
  };
}

/**
 * Creates an invoice. Membership creation uses this internally so there is one
 * invoice-numbering path. A standalone invoice may omit the membership link.
 */
function createInvoiceInternal_(auth, body, options) {
  options = options || {};
  var settings = readSettings_().values;
  var subtotal = money_(body.subtotal, "Subtotal", { min: 0, max: 10000000 });
  var discount = money_(body.discount === undefined ? 0 : body.discount, "Discount", { min: 0, max: 10000000 });
  var taxPercent = body.taxPercent === undefined ? Number(settingValue_(settings, "default_tax_percent", 0)) : money_(body.taxPercent, "Tax percent", { min: 0, max: 100 });
  var tax = body.tax !== undefined ? money_(body.tax, "Tax", { min: 0 }) : taxFromPercent_(subtotal, discount, taxPercent);
  var totals = computeInvoiceTotals_(subtotal, discount, tax);

  var memberId = optionalString_(body.memberId, 40);
  if (memberId && !findMemberRow_(memberId)) {
    throw nwgError_("NOT_FOUND", "Member " + memberId + " was not found.", { field: "memberId" });
  }
  var invoiceDate = dateValue_(body.invoiceDate) || todayDate_();
  var invoiceNumber = options.invoiceNumber || generateInvoiceNumber_(settings, invoiceDate);
  var record = {
    ID: generateTechId_("inv"),
    "Invoice Number": invoiceNumber,
    "Invoice Date": invoiceDate,
    "Member ID": memberId,
    "Membership ID": optionalString_(body.membershipId, 60),
    Subtotal: totals.subtotal,
    Discount: totals.discount,
    Tax: totals.tax,
    Total: totals.total,
    "Paid Amount": 0,
    Balance: totals.total,
    "Payment Status": invoiceStatusFor_(totals.total, 0),
    Notes: optionalString_(body.notes, 2000),
    "Created At": new Date(),
  };
  appendObject_("Invoices", record);
  var stored = findObjectBy_(readTable_("Invoices"), "Invoice Number", invoiceNumber);
  if (!options.skipAudit) {
    logAuditInternal_(auth.admin, "create_invoice", "Invoices", invoiceNumber, "", publicInvoice_(stored), "Success", {});
  }
  return { invoice: stored };
}

function createInvoiceInternalPublic_(auth, body) {
  if (!optionalString_(body.memberId, 40)) {
    throw nwgError_("VALIDATION_ERROR", "Select a member for this invoice.", { field: "memberId" });
  }
  var result = createInvoiceInternal_(auth, body, {});
  return { invoice: publicInvoice_(result.invoice) };
}

function getPaymentsInternal_(auth, body) {
  var table = readTable_("Payments");
  var invoices = readTable_("Invoices").objects;
  var invoiceByNumber = {};
  invoices.forEach(function (i) { invoiceByNumber[String(i["Invoice Number"] || "").trim().toLowerCase()] = i; });
  var members = readTable_("Members").objects;
  var memberNames = {};
  members.forEach(function (m) { memberNames[String(m["Member ID"] || "").trim()] = m["Full Name"] || ""; });

  var search = optionalString_(body.search, 120).toLowerCase();
  var method = optionalString_(body.method, 30);
  var memberId = optionalString_(body.memberId, 40);
  var from = dateValueIso_(body.from);
  var to = dateValueIso_(body.to);

  var items = table.objects.filter(function (row) {
    if (method && String(row["Payment Method"] || "") !== method) return false;
    if (memberId && String(row["Member ID"] || "").trim() !== memberId) return false;
    var date = dateValueIso_(row["Payment Date"]);
    if (from && date < from) return false;
    if (to && date > to) return false;
    if (search) {
      var haystack = [
        row["Payment ID"],
        row["Invoice Number"],
        row["Member ID"],
        memberNames[String(row["Member ID"] || "").trim()],
        row["Transaction Reference"],
        row["Received By"],
      ].join(" ").toLowerCase();
      if (haystack.indexOf(search) === -1) return false;
    }
    return true;
  });
  items.sort(function (a, b) {
    return String(b["Payment ID"]).localeCompare(String(a["Payment ID"]), undefined, { numeric: true });
  });

  var mapped = items.map(function (row) {
    var inv = invoiceByNumber[String(row["Invoice Number"] || "").trim().toLowerCase()];
    return publicPayment_(row, {
      memberName: memberNames[String(row["Member ID"] || "").trim()] || "",
      invoiceTotal: inv ? round2_(safeNumber_(inv.Total)) : null,
      invoiceBalance: inv ? round2_(safeNumber_(inv.Balance)) : null,
    });
  });
  var paged = paginate_(mapped, body.page, body.pageSize || 25);
  return {
    items: paged.items,
    pagination: { page: paged.page, pageSize: paged.pageSize, total: paged.total, totalPages: paged.totalPages },
    summary: {
      count: mapped.length,
      total: round2_(sum_(mapped, function (p) { return p.amount; })),
      cash: round2_(sum_(mapped.filter(function (p) { return p.method === "Cash"; }), function (p) { return p.amount; })),
      digital: round2_(sum_(mapped.filter(function (p) { return p.method !== "Cash"; }), function (p) { return p.amount; })),
    },
    monthly: monthlyTotals_(mapped, function (p) { return p.paymentDate; }, function (p) { return p.amount; }, 12),
    methods: NWG_PAYMENT_METHODS,
  };
}

function getPaymentByIdInternal_(auth, body) {
  var paymentId = requireString_(body.paymentId, "Payment ID", { maxLength: 60 });
  var row = findObjectBy_(readTable_("Payments"), "Payment ID", paymentId);
  if (!row) throw nwgError_("NOT_FOUND", "Payment " + paymentId + " was not found.");
  var invoice = findObjectBy_(readTable_("Invoices"), "Invoice Number", row["Invoice Number"]);
  var settings = readSettings_().values;
  var member = findMemberRow_(row["Member ID"]);
  return {
    payment: publicPayment_(row, {
      memberName: member ? member["Full Name"] : "",
      invoiceTotal: invoice ? round2_(safeNumber_(invoice.Total)) : null,
      invoiceBalance: invoice ? round2_(safeNumber_(invoice.Balance)) : null,
    }),
    invoice: invoice ? publicInvoice_(invoice, { memberName: member ? member["Full Name"] : "" }) : null,
    member: member ? publicMember_(member, settings) : null,
    business: publicSettings_(settings),
  };
}

function createPaymentInternal_(auth, body, options) {
  options = options || {};
  var settings = readSettings_().values;
  var invoiceNumber = requireString_(body.invoiceNumber, "Invoice number", { maxLength: 60 });
  var invoices = readTable_("Invoices");
  var invoice = findObjectBy_(invoices, "Invoice Number", invoiceNumber);
  if (!invoice) throw nwgError_("NOT_FOUND", "Invoice " + invoiceNumber + " was not found.", { field: "invoiceNumber" });

  var amount = money_(body.amount, "Amount", { min: 0.01, max: 10000000 });
  var total = round2_(safeNumber_(invoice.Total));
  var alreadyPaid = round2_(safeNumber_(invoice["Paid Amount"]));
  var balance = round2_(Math.max(0, total - alreadyPaid));
  var allowAdvance = settingBool_(settings, "allow_advance_payments", false);
  if (amount > balance + 0.004 && !allowAdvance) {
    throw nwgError_(
      "VALIDATION_ERROR",
      "This payment is more than the outstanding balance of " + formatMoney_(balance, settings) + ". Reduce the amount or enable advance payments in Settings.",
      { field: "amount", balance: balance }
    );
  }
  if (total <= 0) {
    throw nwgError_("VALIDATION_ERROR", "This invoice has no amount due.", { field: "amount" });
  }

  var paymentDate = dateValue_(body.paymentDate) || todayDate_();
  var method = requireEnum_(body.method || body.paymentMethod || "Cash", NWG_PAYMENT_METHODS, "Payment method");
  var reference = optionalString_(body.reference || body.transactionReference, 120);
  if ((method === "UPI" || method === "Bank Transfer" || method === "Card") && !reference && !options.allowMissingReference) {
    // A reference is strongly recommended but not forced for card terminals that
    // do not print one; record the warning instead of blocking the counter.
    reference = "";
  }
  var record = {
    ID: generateTechId_("pay"),
    "Payment ID": generatePaymentId_(),
    "Invoice Number": invoice["Invoice Number"],
    "Member ID": invoice["Member ID"] || optionalString_(body.memberId, 40),
    "Payment Date": paymentDate,
    Amount: amount,
    "Payment Method": method,
    "Transaction Reference": reference,
    "Received By": optionalString_(body.receivedBy, 120) || (auth && auth.admin ? auth.admin.fullName : ""),
    Notes: optionalString_(body.notes, 1000),
    "Created At": new Date(),
  };
  appendObject_("Payments", record);
  var stored = findObjectBy_(readTable_("Payments"), "Payment ID", record["Payment ID"]);
  var updatedInvoice = recalcInvoiceRow_(findObjectBy_(readTable_("Invoices"), "Invoice Number", invoiceNumber));

  if (!options.skipAudit) {
    logAuditInternal_(auth.admin, "create_payment", "Payments", record["Payment ID"], { invoiceBalance: balance }, {
      amount: amount,
      invoiceNumber: invoiceNumber,
      invoiceBalance: updatedInvoice.Balance,
    }, "Success", {});
  }
  return { payment: stored, invoice: updatedInvoice };
}

function createPaymentInternalPublic_(auth, body) {
  var result = createPaymentInternal_(auth, body, {});
  return {
    payment: publicPayment_(result.payment),
    invoice: publicInvoice_(result.invoice, { memberName: (findMemberRow_(result.invoice["Member ID"]) || {})["Full Name"] || "" }),
  };
}

function formatMoney_(value, settings) {
  var symbol = (settings && settings.currency_symbol) || "₹";
  return symbol + " " + Number(value || 0).toFixed(2);
}

/** Creates a payment only if the request supplied a positive amount. */
function maybeCreateInitialPayment_(auth, invoice, paymentInput, options) {
  if (!paymentInput) return null;
  var amount = paymentInput.amount === undefined ? paymentInput.amountPaid : paymentInput.amount;
  if (amount === undefined || amount === null || String(amount).trim() === "" || Number(amount) === 0) return null;
  var body = assignInto_(cloneJson_(paymentInput), {
    invoiceNumber: invoice["Invoice Number"],
    amount: amount,
    memberId: invoice["Member ID"],
    paymentDate: paymentInput.paymentDate || invoice["Invoice Date"],
  });
  var result = createPaymentInternal_(auth, body, { skipAudit: true, allowMissingReference: options && options.allowMissingReference });
  return result.payment;
}

function monthlyTotals_(items, dateFn, valueFn, months) {
  var count = months || 12;
  var out = [];
  var now = todayDate_();
  for (var i = count - 1; i >= 0; i--) {
    var d = new Date(now.getFullYear(), now.getMonth() - i, 1, 12, 0, 0, 0);
    out.push({ key: monthKey_(d), label: monthLabel_(monthKey_(d)), value: 0 });
  }
  var index = {};
  out.forEach(function (bucket, idx) { index[bucket.key] = idx; });
  for (var j = 0; j < items.length; j++) {
    var key = monthKey_(dateFn(items[j]));
    if (index[key] === undefined) continue;
    out[index[key]].value = round2_(out[index[key]].value + safeNumber_(valueFn(items[j])));
  }
  return out;
}
