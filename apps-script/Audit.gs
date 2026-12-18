/**
 * Audit logging. Every sensitive action writes one row. Failures are recorded
 * too, so a denied or failed operation leaves a trail.
 */

function logAuditInternal_(admin, action, moduleName, recordId, previousValue, newValue, result, details) {
  try {
    var now = new Date();
    appendObject_("Audit Log", {
      ID: generateTechId_("aud"),
      Timestamp: now,
      "Admin ID": admin && admin.adminId ? admin.adminId : "",
      "Admin Name": admin && admin.fullName ? admin.fullName : "System",
      Action: String(action || "unknown").slice(0, 60),
      Module: String(moduleName || "").slice(0, 40),
      "Record ID": String(recordId || "").slice(0, 80),
      "Previous Value": previousValue === undefined || previousValue === null ? "" : safeJson_(previousValue, 3000),
      "New Value": newValue === undefined || newValue === null ? "" : safeJson_(newValue, 3000),
      Result: String(result || "Success").slice(0, 20),
      Details: details === undefined || details === null ? "" : safeJson_(details, 3000),
    });
  } catch (err) {
    // Audit failures must never break the operation, but log to Stackdriver.
    console.error("Audit log write failed: " + err.message);
  }
}

function getAuditLogsInternal_(auth, body) {
  var table = readTable_("Audit Log");
  var search = optionalString_(body.search, 120).toLowerCase();
  var moduleFilter = optionalString_(body.module, 40);
  var resultFilter = optionalString_(body.result, 20);
  var actionFilter = optionalString_(body.actionFilter, 60);
  var from = dateValueIso_(body.from);
  var to = dateValueIso_(body.to);

  var items = table.objects.filter(function (row) {
    if (from || to) {
      var stamp = row.Timestamp instanceof Date ? dateOnly_(row.Timestamp) : dateValueIso_(row.Timestamp);
      if (from && stamp < from) return false;
      if (to && stamp > to) return false;
    }
    if (moduleFilter && String(row.Module || "") !== moduleFilter) return false;
    if (resultFilter && String(row.Result || "") !== resultFilter) return false;
    if (actionFilter && String(row.Action || "") !== actionFilter) return false;
    if (search) {
      var haystack = [row["Admin Name"], row.Action, row.Module, row["Record ID"], row.Details, row["New Value"]]
        .join(" ")
        .toLowerCase();
      if (haystack.indexOf(search) === -1) return false;
    }
    return true;
  });

  items.sort(function (a, b) {
    var at = a.Timestamp instanceof Date ? a.Timestamp.getTime() : new Date(a.Timestamp).getTime() || 0;
    var bt = b.Timestamp instanceof Date ? b.Timestamp.getTime() : new Date(b.Timestamp).getTime() || 0;
    return bt - at;
  });

  var mapped = items.map(function (row) {
    return {
      id: row.ID || "",
      timestamp: isoDateTime_(row.Timestamp),
      adminId: row["Admin ID"] || "",
      adminName: row["Admin Name"] || "System",
      action: row.Action || "",
      module: row.Module || "",
      recordId: row["Record ID"] || "",
      previousValue: row["Previous Value"] || "",
      newValue: row["New Value"] || "",
      result: row.Result || "",
      details: row.Details || "",
    };
  });

  var paged = paginate_(mapped, body.page, body.pageSize || 50);
  return {
    items: paged.items,
    pagination: { page: paged.page, pageSize: paged.pageSize, total: paged.total, totalPages: paged.totalPages },
    filters: { modules: uniqueStrings_(table.objects.map(function (r) { return r.Module; })), actions: uniqueStrings_(table.objects.map(function (r) { return r.Action; })).sort() },
  };
}
