/**
 * Expenses: gym running costs. Entries are soft-deleted so financial history is
 * never silently removed.
 */

function publicExpense_(row) {
  return {
    id: row.ID || "",
    expenseId: row["Expense ID"] || "",
    date: dateValueIso_(row["Expense Date"]),
    category: row.Category || "Other",
    amount: round2_(safeNumber_(row.Amount)),
    paymentMethod: row["Payment Method"] || "",
    description: row.Description || "",
    recordedBy: row["Recorded By"] || "",
    createdAt: isoDateTime_(row["Created At"]),
    updatedAt: isoDateTime_(row["Updated At"]),
    deletedAt: isoDateTime_(row["Deleted At"]),
  };
}

function getExpensesInternal_(auth, body) {
  var table = readTable_("Expenses");
  var includeDeleted = parseBool_(body.includeDeleted, false);
  var search = optionalString_(body.search, 120).toLowerCase();
  var category = optionalString_(body.category, 60);
  var method = optionalString_(body.method, 30);
  var from = dateValueIso_(body.from);
  var to = dateValueIso_(body.to);

  var items = table.objects.filter(function (row) {
    if (!includeDeleted && row["Deleted At"]) return false;
    if (category && String(row.Category || "") !== category) return false;
    if (method && String(row["Payment Method"] || "") !== method) return false;
    var date = dateValueIso_(row["Expense Date"]);
    if (from && date < from) return false;
    if (to && date > to) return false;
    if (search) {
      var haystack = [row["Expense ID"], row.Category, row.Description, row["Recorded By"]].join(" ").toLowerCase();
      if (haystack.indexOf(search) === -1) return false;
    }
    return true;
  });
  items.sort(function (a, b) {
    var cmp = compareIsoDates_(b["Expense Date"], a["Expense Date"]);
    if (cmp !== 0) return cmp;
    return String(b["Expense ID"]).localeCompare(String(a["Expense ID"]), undefined, { numeric: true });
  });
  var mapped = items.map(publicExpense_);
  var paged = paginate_(mapped, body.page, body.pageSize || 25);
  var active = mapped.filter(function (e) { return !e.deletedAt; });
  return {
    items: paged.items,
    pagination: { page: paged.page, pageSize: paged.pageSize, total: paged.total, totalPages: paged.totalPages },
    summary: {
      count: active.length,
      total: round2_(sum_(active, function (e) { return e.amount; })),
      thisMonth: round2_(sum_(active.filter(function (e) { return monthKey_(e.date) === monthKey_(todayDate_()); }), function (e) { return e.amount; })),
      cash: round2_(sum_(active.filter(function (e) { return e.paymentMethod === "Cash"; }), function (e) { return e.amount; })),
      digital: round2_(sum_(active.filter(function (e) { return e.paymentMethod !== "Cash"; }), function (e) { return e.amount; })),
    },
    categories: NWG_EXPENSE_CATEGORIES,
    methods: NWG_PAYMENT_METHODS,
    byCategory: (function () {
      var grouped = groupSum_(active, function (e) { return e.category; }, function (e) { return e.amount; });
      return Object.keys(grouped).map(function (key) { return { category: key, amount: round2_(grouped[key]) }; }).sort(function (a, b) { return b.amount - a.amount; });
    })(),
    monthly: monthlyTotals_(active, function (e) { return e.date; }, function (e) { return e.amount; }, 12),
  };
}

function validateExpenseInput_(body, existing) {
  var date = dateValue_(body.date !== undefined ? body.date : body.expenseDate) || (existing ? dateValue_(existing["Expense Date"]) : todayDate_());
  var category = requireEnum_(body.category !== undefined ? body.category : (existing ? existing.Category : ""), NWG_EXPENSE_CATEGORIES, "Category");
  var amount = money_(body.amount !== undefined ? body.amount : (existing ? existing.Amount : ""), "Amount", { min: 0.01, max: 10000000 });
  var method = requireEnum_(body.method !== undefined ? body.method : body.paymentMethod !== undefined ? body.paymentMethod : (existing ? existing["Payment Method"] : "Cash"), NWG_PAYMENT_METHODS, "Payment method");
  var description = optionalString_(body.description !== undefined ? body.description : (existing ? existing.Description : ""), 1000);
  if (!description) throw nwgError_("VALIDATION_ERROR", "Describe the expense so the record is auditable.", { field: "description" });
  return { date: date, category: category, amount: amount, method: method, description: description };
}

function createExpenseInternal_(auth, body) {
  var input = validateExpenseInput_(body, null);
  var now = new Date();
  var record = {
    ID: generateTechId_("exp"),
    "Expense ID": generateExpenseId_(),
    "Expense Date": input.date,
    Category: input.category,
    Amount: input.amount,
    "Payment Method": input.method,
    Description: input.description,
    "Recorded By": optionalString_(body.recordedBy, 120) || (auth && auth.admin ? auth.admin.fullName : ""),
    "Created At": now,
    "Updated At": now,
    "Deleted At": null,
  };
  appendObject_("Expenses", record);
  logAuditInternal_(auth.admin, "create_expense", "Expenses", record["Expense ID"], "", publicExpense_(record), "Success", {});
  return { expense: publicExpense_(findObjectBy_(readTable_("Expenses"), "Expense ID", record["Expense ID"])) };
}

function updateExpenseInternal_(auth, body) {
  var expenseId = requireString_(body.expenseId, "Expense ID", { maxLength: 60 });
  var row = findObjectBy_(readTable_("Expenses"), "Expense ID", expenseId);
  if (!row) throw nwgError_("NOT_FOUND", "Expense " + expenseId + " was not found.");
  if (row["Deleted At"]) throw nwgError_("CONFLICT", "This expense is deleted. Restore it before editing.");
  var before = publicExpense_(row);
  var input = validateExpenseInput_(body, row);
  row["Expense Date"] = input.date;
  row.Category = input.category;
  row.Amount = input.amount;
  row["Payment Method"] = input.method;
  row.Description = input.description;
  row["Updated At"] = new Date();
  updateObject_("Expenses", row);
  logAuditInternal_(auth.admin, "update_expense", "Expenses", expenseId, before, publicExpense_(row), "Success", {});
  return { expense: publicExpense_(row) };
}

function deleteExpenseInternal_(auth, body) {
  var expenseId = requireString_(body.expenseId, "Expense ID", { maxLength: 60 });
  var row = findObjectBy_(readTable_("Expenses"), "Expense ID", expenseId);
  if (!row) throw nwgError_("NOT_FOUND", "Expense " + expenseId + " was not found.");
  if (row["Deleted At"]) return { expense: publicExpense_(row), alreadyDeleted: true };
  var before = publicExpense_(row);
  var now = new Date();
  row["Deleted At"] = now;
  row["Updated At"] = now;
  updateObject_("Expenses", row);
  logAuditInternal_(auth.admin, "delete_expense", "Expenses", expenseId, before, { deleted: true }, "Success", {});
  return { expense: publicExpense_(row) };
}

function restoreExpenseInternal_(auth, row) {
  row["Deleted At"] = null;
  row["Updated At"] = new Date();
  updateObject_("Expenses", row);
}
