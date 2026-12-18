/**
 * Dashboard metrics and report datasets. Everything is derived from the sheets
 * on each request, so the dashboard cannot drift from the database.
 */

function dashboardCacheSignature_() {
  try {
    var ss = getDb_();
    var names = ["Members", "Memberships", "Invoices", "Payments", "Expenses", "Reminder Log", "Plans"];
    var parts = [];
    for (var i = 0; i < names.length; i++) {
      var sheet = ss.getSheetByName(names[i]);
      parts.push(names[i] + ":" + (sheet ? sheet.getLastRow() : 0));
    }
    return parts.join("|");
  } catch (err) {
    return "";
  }
}

function getDashboardInternal_(auth, body) {
  var settings = readSettings_().values;
  var today = todayIso_();
  var expiringWindow = settingInt_(settings, "dashboard_expiring_days", 5);
  var members = readTable_("Members").objects.filter(function (m) { return !m["Deleted At"]; });
  var memberships = readTable_("Memberships").objects;
  var invoices = readTable_("Invoices").objects;
  var payments = readTable_("Payments").objects;
  var expenses = readTable_("Expenses").objects.filter(function (e) { return !e["Deleted At"]; });
  var reminders = readTable_("Reminder Log").objects;
  var plans = readTable_("Plans").objects;

  var monthNow = monthKey_(todayDate_());
  var monthStart = dateOnly_(startOfMonth_(todayDate_()));
  var monthEnd = dateOnly_(endOfMonth_(todayDate_()));

  var memberStatus = countBy_(members, function (m) { return String(m.Status || "Unknown"); });
  var expiringSoon = members.filter(function (m) {
    if (!m["Expiry Date"] || String(m.Status) !== "Active") return false;
    var d = diffDays_(dateValue_(m["Expiry Date"]), todayDate_());
    return d >= 0 && d <= expiringWindow;
  });

  var monthPayments = payments.filter(function (p) { return isDateInRange_(p["Payment Date"], monthStart, monthEnd); });
  var monthExpenses = expenses.filter(function (e) { return isDateInRange_(e["Expense Date"], monthStart, monthEnd); });
  var monthInvoices = invoices.filter(function (i) { return isDateInRange_(i["Invoice Date"], monthStart, monthEnd); });
  var todayPayments = payments.filter(function (p) { return dateValueIso_(p["Payment Date"]) === today; });
  var newThisMonth = members.filter(function (m) { return isDateInRange_(m["Joining Date"], monthStart, monthEnd); });

  var outstanding = invoices.filter(function (i) { return safeNumber_(i.Balance) > 0.004; });
  var totalBilled = round2_(sum_(invoices, function (i) { return i.Total; }));
  var totalCollected = round2_(sum_(payments, function (p) { return p.Amount; }));
  var totalExpenses = round2_(sum_(expenses, function (e) { return e.Amount; }));

  var collectionsSeries = monthlyTotals_(payments, function (p) { return p["Payment Date"]; }, function (p) { return p.Amount; }, 12);
  var expenseSeries = monthlyTotals_(expenses, function (e) { return e["Expense Date"]; }, function (e) { return e.Amount; }, 12);
  var billingSeries = monthlyTotals_(invoices, function (i) { return i["Invoice Date"]; }, function (i) { return i.Total; }, 12);

  var financialSeries = collectionsSeries.map(function (row, idx) {
    return {
      key: row.key,
      label: row.label,
      collected: row.value,
      billed: billingSeries[idx].value,
      expenses: expenseSeries[idx].value,
      net: round2_(row.value - expenseSeries[idx].value),
    };
  });

  var memberSeries = (function () {
    var buckets = [];
    var now = todayDate_();
    for (var i = 11; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1, 12, 0, 0, 0);
      buckets.push({ key: monthKey_(d), label: monthLabel_(monthKey_(d)), value: 0 });
    }
    var byKey = {};
    buckets.forEach(function (b, idx) { byKey[b.key] = idx; });
    members.forEach(function (m) {
      var k = monthKey_(m["Joining Date"]);
      if (byKey[k] !== undefined) buckets[byKey[k]].value++;
    });
    return buckets;
  })();

  var planCounts = countBy_(memberships.filter(function (m) { return String(m.Status) !== "Cancelled"; }), function (m) { return String(m.Plan || "Unassigned"); });
  var planDistribution = Object.keys(planCounts).map(function (name) { return { name: name, value: planCounts[name] }; }).sort(function (a, b) { return b.value - a.value; });
  var methodCounts = groupSum_(monthPayments, function (p) { return String(p["Payment Method"] || "Other"); }, function (p) { return p.Amount; });
  var paymentMethods = Object.keys(methodCounts).map(function (name) { return { name: name, value: round2_(methodCounts[name]) }; }).sort(function (a, b) { return b.value - a.value; });

  var memberNames = {};
  members.forEach(function (m) { memberNames[String(m["Member ID"] || "").trim()] = m["Full Name"] || ""; });

  var upcomingExpiries = expiringSoon
    .sort(function (a, b) { return compareIsoDates_(a["Expiry Date"], b["Expiry Date"]); })
    .slice(0, 8)
    .map(function (m) {
      return {
        memberId: m["Member ID"],
        fullName: m["Full Name"],
        phone: m.Phone,
        plan: m["Current Plan"],
        expiryDate: dateValueIso_(m["Expiry Date"]),
        daysLeft: diffDays_(dateValue_(m["Expiry Date"]), todayDate_()),
        status: m.Status,
      };
    });

  var recentPayments = payments
    .slice()
    .sort(function (a, b) { return compareIsoDates_(b["Payment Date"], a["Payment Date"]); })
    .slice(0, 6)
    .map(function (p) {
      return {
        paymentId: p["Payment ID"],
        invoiceNumber: p["Invoice Number"],
        memberId: p["Member ID"],
        memberName: memberNames[String(p["Member ID"] || "").trim()] || "",
        amount: round2_(safeNumber_(p.Amount)),
        method: p["Payment Method"],
        paymentDate: dateValueIso_(p["Payment Date"]),
      };
    });

  var outstandingInvoices = outstanding
    .sort(function (a, b) { return safeNumber_(b.Balance) - safeNumber_(a.Balance); })
    .slice(0, 6)
    .map(function (i) {
      return {
        invoiceNumber: i["Invoice Number"],
        memberId: i["Member ID"],
        memberName: memberNames[String(i["Member ID"] || "").trim()] || "",
        total: round2_(safeNumber_(i.Total)),
        balance: round2_(safeNumber_(i.Balance)),
        paymentStatus: i["Payment Status"],
        invoiceDate: dateValueIso_(i["Invoice Date"]),
      };
    });

  var reminderMonth = reminders.filter(function (r) { return isDateInRange_(r["Created At"], monthStart, monthEnd); });
  var reminderStatus = countBy_(reminderMonth, function (r) { return String(r.Status || "Unknown"); });

  var alerts = [];
  var mobilePlans = plans.filter(function (p) { return parseBool_(p.Active, true) && safeNumber_(p.Price) <= 0 && Number(p["Duration (Days)"]) > 0; });
  if (mobilePlans.length) {
    alerts.push({ level: "warning", title: "Plan prices need to be set", message: mobilePlans.length + " active plan(s) still have a ₹0 price. Set real prices in Plans before selling them.", action: "plans" });
  }
  if (!getScriptProp_(NWG_WHATSAPP_TOKEN_PROPERTY) && (settingValue_(settings, "whatsapp_mode", "manual") !== "manual")) {
    alerts.push({ level: "warning", title: "WhatsApp auto-send is not configured", message: "Add the Meta Cloud API access token in Apps Script Script Properties, or switch WhatsApp mode to Manual.", action: "whatsapp" });
  }
  var expiredOutstanding = outstanding.filter(function (i) { return compareIsoDates_(i["Invoice Date"], addDays_(todayDate_(), -30)) < 0; });
  if (expiredOutstanding.length) {
    alerts.push({ level: "info", title: "Old unpaid invoices", message: expiredOutstanding.length + " invoice(s) have been unpaid for more than 30 days.", action: "invoices" });
  }

  return {
    generatedAt: new Date().toISOString(),
    business: {
      name: settingValue_(settings, "gym_name", NWG_APP_NAME),
      address: settingValue_(settings, "gym_address", ""),
      phone: settingValue_(settings, "gym_phone", ""),
      currency: settingValue_(settings, "currency", "INR"),
      currencySymbol: settingValue_(settings, "currency_symbol", "₹"),
      timezone: settingValue_(settings, "timezone", "Asia/Kolkata"),
      whatsappMode: settingValue_(settings, "whatsapp_mode", "manual"),
      logoUrl: settingValue_(settings, "logo_url", ""),
    },
    metrics: {
      totalMembers: members.length,
      activeMembers: memberStatus.Active || 0,
      expiredMembers: memberStatus.Expired || 0,
      inactiveMembers: memberStatus.Inactive || 0,
      cancelledMembers: memberStatus.Cancelled || 0,
      expiringSoon: expiringSoon.length,
      newThisMonth: newThisMonth.length,
      totalMemberships: memberships.length,
      activeMemberships: memberships.filter(function (m) { return String(m.Status) === "Active"; }).length,
      totalBilled: totalBilled,
      totalCollected: totalCollected,
      totalExpenses: totalExpenses,
      outstanding: round2_(sum_(outstanding, function (i) { return i.Balance; })),
      outstandingInvoices: outstanding.length,
      monthBilled: round2_(sum_(monthInvoices, function (i) { return i.Total; })),
      monthCollected: round2_(sum_(monthPayments, function (p) { return p.Amount; })),
      monthExpenses: round2_(sum_(monthExpenses, function (e) { return e.Amount; })),
      monthNet: round2_(sum_(monthPayments, function (p) { return p.Amount; }) - sum_(monthExpenses, function (e) { return e.Amount; })),
      todayCollected: round2_(sum_(todayPayments, function (p) { return p.Amount; })),
      todayPayments: todayPayments.length,
      reminderSentThisMonth: reminderMonth.filter(function (r) { return String(r.Status) === "Sent" || String(r.Status) === "Delivered" || String(r.Status) === "Read"; }).length,
      reminderOpenedThisMonth: reminderMonth.filter(function (r) { return String(r.Status) === "Opened"; }).length,
    },
    charts: {
      financial: financialSeries,
      members: memberSeries,
      planDistribution: planDistribution,
      paymentMethods: paymentMethods,
    },
    upcomingExpiries: upcomingExpiries,
    recentPayments: recentPayments,
    outstandingInvoices: outstandingInvoices,
    reminderStatus: Object.keys(reminderStatus).map(function (k) { return { name: k, value: reminderStatus[k] }; }),
    alerts: alerts,
    expiringWindowDays: expiringWindow,
  };
}

function getReportsInternal_(auth, body) {
  var report = optionalString_(body.report, 40) || "financial";
  var settings = readSettings_().values;
  var currency = settingValue_(settings, "currency_symbol", "₹");
  var from = dateValueIso_(body.from) || dateOnly_(addDays_(startOfMonth_(todayDate_()), -335));
  var to = dateValueIso_(body.to) || todayIso_();
  if (compareIsoDates_(from, to) > 0) throw nwgError_("VALIDATION_ERROR", "The start date must be on or before the end date.");

  var payments = readTable_("Payments").objects.filter(function (p) { return isDateInRange_(p["Payment Date"], from, to); });
  var expenses = readTable_("Expenses").objects.filter(function (e) { return !e["Deleted At"] && isDateInRange_(e["Expense Date"], from, to); });
  var invoices = readTable_("Invoices").objects.filter(function (i) { return isDateInRange_(i["Invoice Date"], from, to); });
  var members = readTable_("Members").objects.filter(function (m) { return !m["Deleted At"]; });
  var memberships = readTable_("Memberships").objects.filter(function (m) { return isDateInRange_(m["Start Date"], from, to); });
  var reminders = readTable_("Reminder Log").objects.filter(function (r) { return isDateInRange_(r["Created At"], from, to); });

  var result = {
    report: report,
    title: "Financial Report",
    range: { from: from, to: to },
    currencySymbol: currency,
    generatedAt: new Date().toISOString(),
    summary: [],
    columns: [],
    rows: [],
    charts: {},
  };

  if (report === "members") {
    result.title = "Member Report";
    var statusCount = countBy_(members, function (m) { return String(m.Status || "Unknown"); });
    result.summary = [
      { label: "Total members", value: members.length },
      { label: "Active", value: statusCount.Active || 0 },
      { label: "Expired", value: statusCount.Expired || 0 },
      { label: "Inactive", value: statusCount.Inactive || 0 },
      { label: "Joined in range", value: members.filter(function (m) { return isDateInRange_(m["Joining Date"], from, to); }).length },
    ];
    result.columns = [
      { key: "memberId", label: "Member ID" },
      { key: "fullName", label: "Name" },
      { key: "phone", label: "Phone" },
      { key: "gender", label: "Gender" },
      { key: "plan", label: "Plan" },
      { key: "start", label: "Start" },
      { key: "expiry", label: "Expiry" },
      { key: "status", label: "Status" },
      { key: "joiningDate", label: "Joined" },
    ];
    result.rows = members.map(function (m) {
      return {
        memberId: m["Member ID"],
        fullName: m["Full Name"],
        phone: formatPhoneDisplay_(m.Phone),
        gender: m.Gender || "",
        plan: m["Current Plan"] || "",
        start: dateValueIso_(m["Membership Start"]),
        expiry: dateValueIso_(m["Expiry Date"]),
        status: m.Status || "",
        joiningDate: dateValueIso_(m["Joining Date"]),
      };
    }).sort(function (a, b) { return String(a.fullName).localeCompare(String(b.fullName)); });
    result.charts.byStatus = Object.keys(statusCount).map(function (k) { return { name: k, value: statusCount[k] }; });
    result.charts.byPlan = Object.keys(countBy_(members, function (m) { return m["Current Plan"] || "Unassigned"; })).map(function (k) {
      return { name: k, value: countBy_(members, function (m) { return m["Current Plan"] || "Unassigned"; })[k] };
    });
    result.charts.joined = monthlyTotals_(members, function (m) { return m["Joining Date"]; }, function () { return 1; }, 12);
    return result;
  }

  if (report === "memberships") {
    result.title = "Membership Report";
    result.summary = [
      { label: "Memberships started", value: memberships.length },
      { label: "New", value: memberships.filter(function (m) { return m.Type === "New"; }).length },
      { label: "Renewals", value: memberships.filter(function (m) { return m.Type === "Renewal"; }).length },
      { label: "Extensions", value: memberships.filter(function (m) { return m.Type === "Extension"; }).length },
      { label: "Net value", value: currency + " " + round2_(sum_(memberships.filter(function (m) { return m.Status !== "Cancelled"; }), function (m) { return m["Net Amount"]; })) },
    ];
    var memberNames = {};
    members.forEach(function (m) { memberNames[String(m["Member ID"] || "").trim()] = m["Full Name"] || ""; });
    result.columns = [
      { key: "membershipId", label: "Membership" },
      { key: "memberId", label: "Member ID" },
      { key: "memberName", label: "Member" },
      { key: "plan", label: "Plan" },
      { key: "type", label: "Type" },
      { key: "start", label: "Start" },
      { key: "end", label: "End" },
      { key: "days", label: "Days" },
      { key: "net", label: "Net " + currency },
      { key: "status", label: "Status" },
    ];
    result.rows = memberships.map(function (m) {
      return {
        membershipId: m["Membership ID"],
        memberId: m["Member ID"],
        memberName: memberNames[String(m["Member ID"] || "").trim()] || "",
        plan: m.Plan,
        type: m.Type,
        start: dateValueIso_(m["Start Date"]),
        end: dateValueIso_(m["End Date"]),
        days: Number(m["Duration (Days)"]) || 0,
        net: round2_(safeNumber_(m["Net Amount"])),
        status: m.Status,
      };
    }).sort(function (a, b) { return a.start < b.start ? 1 : -1; });
    result.charts.byType = Object.keys(countBy_(memberships, function (m) { return m.Type || "New"; })).map(function (k) {
      return { name: k, value: countBy_(memberships, function (m) { return m.Type || "New"; })[k] };
    });
    result.charts.byPlan = Object.keys(countBy_(memberships, function (m) { return m.Plan || "Unassigned"; })).map(function (k) {
      return { name: k, value: countBy_(memberships, function (m) { return m.Plan || "Unassigned"; })[k] };
    });
    return result;
  }

  if (report === "expenses") {
    result.title = "Expense Report";
    result.summary = [
      { label: "Entries", value: expenses.length },
      { label: "Total expenses", value: currency + " " + round2_(sum_(expenses, function (e) { return e.Amount; })) },
      { label: "Cash", value: currency + " " + round2_(sum_(expenses.filter(function (e) { return e["Payment Method"] === "Cash"; }), function (e) { return e.Amount; })) },
      { label: "Digital", value: currency + " " + round2_(sum_(expenses.filter(function (e) { return e["Payment Method"] !== "Cash"; }), function (e) { return e.Amount; })) },
    ];
    result.columns = [
      { key: "expenseId", label: "Expense ID" },
      { key: "date", label: "Date" },
      { key: "category", label: "Category" },
      { key: "amount", label: "Amount " + currency },
      { key: "method", label: "Method" },
      { key: "description", label: "Description" },
      { key: "recordedBy", label: "Recorded by" },
    ];
    result.rows = expenses.map(function (e) {
      return {
        expenseId: e["Expense ID"],
        date: dateValueIso_(e["Expense Date"]),
        category: e.Category,
        amount: round2_(safeNumber_(e.Amount)),
        method: e["Payment Method"],
        description: e.Description,
        recordedBy: e["Recorded By"],
      };
    }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var catTotals = groupSum_(expenses, function (e) { return e.Category || "Other"; }, function (e) { return e.Amount; });
    result.charts.byCategory = Object.keys(catTotals).map(function (k) { return { name: k, value: round2_(catTotals[k]) }; }).sort(function (a, b) { return b.value - a.value; });
    result.charts.monthly = monthlyTotals_(expenses, function (e) { return e["Expense Date"]; }, function (e) { return e.Amount; }, 12);
    return result;
  }

  if (report === "outstanding") {
    result.title = "Outstanding Payments Report";
    var outstanding = invoices.filter(function (i) { return safeNumber_(i.Balance) > 0.004; });
    var names = {};
    members.forEach(function (m) { names[String(m["Member ID"] || "").trim()] = m["Full Name"] || ""; });
    result.summary = [
      { label: "Unpaid invoices", value: outstanding.length },
      { label: "Total outstanding", value: currency + " " + round2_(sum_(outstanding, function (i) { return i.Balance; })) },
      { label: "Billed in range", value: currency + " " + round2_(sum_(invoices, function (i) { return i.Total; })) },
      { label: "Collected in range", value: currency + " " + round2_(sum_(payments, function (p) { return p.Amount; })) },
    ];
    result.columns = [
      { key: "invoiceNumber", label: "Invoice" },
      { key: "invoiceDate", label: "Date" },
      { key: "memberId", label: "Member ID" },
      { key: "memberName", label: "Member" },
      { key: "total", label: "Total " + currency },
      { key: "paid", label: "Paid " + currency },
      { key: "balance", label: "Balance " + currency },
      { key: "status", label: "Status" },
      { key: "ageDays", label: "Age (days)" },
    ];
    result.rows = outstanding.map(function (i) {
      return {
        invoiceNumber: i["Invoice Number"],
        invoiceDate: dateValueIso_(i["Invoice Date"]),
        memberId: i["Member ID"],
        memberName: names[String(i["Member ID"] || "").trim()] || "",
        total: round2_(safeNumber_(i.Total)),
        paid: round2_(safeNumber_(i["Paid Amount"])),
        balance: round2_(safeNumber_(i.Balance)),
        status: i["Payment Status"],
        ageDays: diffDays_(todayDate_(), dateValue_(i["Invoice Date"])),
      };
    }).sort(function (a, b) { return b.balance - a.balance; });
    result.charts.ageing = (function () {
      var buckets = [
        { name: "0–30 days", value: 0 },
        { name: "31–60 days", value: 0 },
        { name: "61–90 days", value: 0 },
        { name: "90+ days", value: 0 },
      ];
      result.rows.forEach(function (r) {
        var idx = r.ageDays <= 30 ? 0 : r.ageDays <= 60 ? 1 : r.ageDays <= 90 ? 2 : 3;
        buckets[idx].value = round2_(buckets[idx].value + r.balance);
      });
      return buckets;
    })();
    return result;
  }

  if (report === "reminders") {
    result.title = "WhatsApp Reminder Report";
    result.summary = [
      { label: "Reminder rows", value: reminders.length },
      { label: "Manual opened", value: reminders.filter(function (r) { return r.Status === "Opened"; }).length },
      { label: "Confirmed sent", value: reminders.filter(function (r) { return r.Status === "Sent"; }).length },
      { label: "Delivered/read", value: reminders.filter(function (r) { return r.Status === "Delivered" || r.Status === "Read"; }).length },
      { label: "Failed/skipped", value: reminders.filter(function (r) { return r.Status === "Failed" || r.Status === "Skipped"; }).length },
    ];
    result.columns = [
      { key: "createdAt", label: "Logged at" },
      { key: "memberId", label: "Member ID" },
      { key: "memberName", label: "Member" },
      { key: "phone", label: "WhatsApp" },
      { key: "type", label: "Reminder" },
      { key: "mode", label: "Mode" },
      { key: "status", label: "Status" },
      { key: "sentAt", label: "Sent at" },
      { key: "error", label: "Error" },
    ];
    result.rows = reminders.map(function (r) {
      return {
        createdAt: isoDateTime_(r["Created At"]),
        memberId: r["Member ID"],
        memberName: r["Member Name"],
        phone: formatPhoneDisplay_(r["WhatsApp Number"]),
        type: r["Reminder Type"],
        mode: r["Reminder Mode"],
        status: r.Status,
        sentAt: isoDateTime_(r["Sent At"]),
        error: r["Error Details"] || "",
      };
    }).sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
    result.charts.byStatus = Object.keys(countBy_(reminders, function (r) { return r.Status || "Unknown"; })).map(function (k) {
      return { name: k, value: countBy_(reminders, function (r) { return r.Status || "Unknown"; })[k] };
    });
    result.charts.monthly = monthlyTotals_(reminders, function (r) { return r["Created At"]; }, function () { return 1; }, 12);
    return result;
  }

  // Financial report (default).
  var collections = round2_(sum_(payments, function (p) { return p.Amount; }));
  var expenseTotal = round2_(sum_(expenses, function (e) { return e.Amount; }));
  var billed = round2_(sum_(invoices, function (i) { return i.Total; }));
  var outstandingTotal = round2_(sum_(invoices, function (i) { return i.Balance; }));
  result.summary = [
    { label: "Billed", value: currency + " " + billed },
    { label: "Collected", value: currency + " " + collections },
    { label: "Outstanding", value: currency + " " + outstandingTotal },
    { label: "Expenses", value: currency + " " + expenseTotal },
    { label: "Net (cash basis)", value: currency + " " + round2_(collections - expenseTotal) },
  ];
  var monthKeys = [];
  var cursor = startOfMonth_(parseDateOnly_(from));
  var last = startOfMonth_(parseDateOnly_(to));
  var guard = 0;
  while (cursor.getTime() <= last.getTime() && guard < 60) {
    monthKeys.push(monthKey_(cursor));
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1, 12, 0, 0, 0);
    guard++;
  }
  var collectedByMonth = groupSum_(payments, function (p) { return monthKey_(p["Payment Date"]); }, function (p) { return p.Amount; });
  var expensesByMonth = groupSum_(expenses, function (e) { return monthKey_(e["Expense Date"]); }, function (e) { return e.Amount; });
  var billedByMonth = groupSum_(invoices, function (i) { return monthKey_(i["Invoice Date"]); }, function (i) { return i.Total; });
  result.rows = monthKeys.map(function (key) {
    var c = round2_(collectedByMonth[key] || 0);
    var e = round2_(expensesByMonth[key] || 0);
    return {
      month: monthLabel_(key),
      billed: round2_(billedByMonth[key] || 0),
      collected: c,
      expenses: e,
      net: round2_(c - e),
    };
  });
  result.columns = [
    { key: "month", label: "Month" },
    { key: "billed", label: "Billed " + currency },
    { key: "collected", label: "Collected " + currency },
    { key: "expenses", label: "Expenses " + currency },
    { key: "net", label: "Net " + currency },
  ];
  var methodTotals = groupSum_(payments, function (p) { return p["Payment Method"] || "Other"; }, function (p) { return p.Amount; });
  var expenseCatTotals = groupSum_(expenses, function (e) { return e.Category || "Other"; }, function (e) { return e.Amount; });
  result.charts = {
    monthly: result.rows,
    byMethod: Object.keys(methodTotals).map(function (k) { return { name: k, value: round2_(methodTotals[k]) }; }),
    byCategory: Object.keys(expenseCatTotals).map(function (k) { return { name: k, value: round2_(expenseCatTotals[k]) }; }).sort(function (a, b) { return b.value - a.value; }),
  };
  result.recentPayments = payments.slice(-10).reverse().map(function (p) {
    return {
      paymentId: p["Payment ID"],
      invoiceNumber: p["Invoice Number"],
      date: dateValueIso_(p["Payment Date"]),
      amount: round2_(safeNumber_(p.Amount)),
      method: p["Payment Method"],
    };
  });
  return result;
}
