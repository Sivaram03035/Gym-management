/**
 * Membership plans. Plan names are unique and prices are always configured by
 * an administrator — no price is assumed by the application.
 */

function publicPlan_(row, usageCount) {
  return {
    id: row.ID || "",
    name: row["Plan Name"] || "",
    durationDays: Number(row["Duration (Days)"]) || 0,
    price: round2_(safeNumber_(row.Price)),
    active: parseBool_(row.Active, true),
    description: row.Description || "",
    usageCount: usageCount === undefined ? null : usageCount,
    createdAt: isoDateTime_(row["Created At"]),
    updatedAt: isoDateTime_(row["Updated At"]),
  };
}

function getPlansInternal_(auth, body) {
  var table = readTable_("Plans");
  var memberships = readTable_("Memberships").objects;
  var usage = countBy_(memberships, function (m) { return String(m.Plan || "").toLowerCase(); });
  var includeInactive = parseBool_(body.includeInactive, true);
  var items = table.objects
    .filter(function (row) { return includeInactive || parseBool_(row.Active, true); })
    .map(function (row) {
      return publicPlan_(row, usage[String(row["Plan Name"] || "").toLowerCase()] || 0);
    });
  items.sort(function (a, b) {
    if (a.active !== b.active) return a.active ? -1 : 1;
    if (a.durationDays !== b.durationDays) return a.durationDays - b.durationDays;
    return a.name.localeCompare(b.name);
  });
  return {
    items: items,
    summary: {
      total: items.length,
      active: items.filter(function (p) { return p.active; }).length,
      needsPricing: items.filter(function (p) { return p.active && p.price <= 0 && p.durationDays !== 0; }).length,
    },
  };
}

function assertPlanNameUnique_(name, exceptRow) {
  var table = readTable_("Plans");
  var wanted = String(name).trim().toLowerCase();
  for (var i = 0; i < table.objects.length; i++) {
    var row = table.objects[i];
    if (exceptRow && row.__row === exceptRow) continue;
    if (String(row["Plan Name"] || "").trim().toLowerCase() === wanted) {
      throw nwgError_("DUPLICATE", "A plan named " + name + " already exists.", { field: "name" });
    }
  }
}

function validatePlanInput_(body, existing) {
  var name = requireString_(body.name !== undefined ? body.name : body.planName, "Plan name", { minLength: 2, maxLength: 80 });
  var duration = requireInt_(body.durationDays, "Duration", { min: 0, max: 3650 });
  var price = money_(body.price, "Price", { min: 0, max: 10000000 });
  var active = body.active === undefined ? true : requireBool_(body.active, "Active");
  var description = optionalString_(body.description, 500);
  if (duration === 0 && name.toLowerCase() !== "custom") {
    throw nwgError_("VALIDATION_ERROR", "Duration must be at least 1 day for a fixed plan. Only a plan named Custom may have 0 days.", { field: "durationDays" });
  }
  if (existing && existing["Plan Name"] && String(existing["Plan Name"]).toLowerCase() === "custom" && duration !== 0) {
    // Renaming Custom or giving it days changes its meaning; block to protect history.
    throw nwgError_("VALIDATION_ERROR", "The Custom plan keeps 0 days so the duration is entered per membership.", { field: "durationDays" });
  }
  if (existing && Number(existing["Duration (Days)"]) > 0 && Number(existing["Duration (Days)"]) !== duration) {
    // A fixed plan's duration is part of its meaning (Monthly = 30 days). Changing
    // it would silently rewrite what renewals buy. Create a new plan instead.
    throw nwgError_(
      "VALIDATION_ERROR",
      "The duration of an existing fixed plan cannot be changed. Create a new plan for a different duration, or use Custom.",
      { field: "durationDays" }
    );
  }
  return { name: name, durationDays: duration, price: price, active: active, description: description };
}

function createPlanInternal_(auth, body) {
  var input = validatePlanInput_(body, null);
  assertPlanNameUnique_(input.name, null);
  var now = new Date();
  var record = {
    ID: generateTechId_("plan"),
    "Plan Name": input.name,
    "Duration (Days)": input.durationDays,
    Price: input.price,
    Active: input.active ? "Yes" : "No",
    Description: input.description,
    "Created At": now,
    "Updated At": now,
  };
  appendObject_("Plans", record);
  logAuditInternal_(auth.admin, "create_plan", "Plans", input.name, "", publicPlan_(record), "Success", {});
  return { plan: publicPlan_(findObjectBy_(readTable_("Plans"), "Plan Name", input.name)) };
}

function updatePlanInternal_(auth, body) {
  var planId = requireString_(body.planId || body.id, "Plan ID", { maxLength: 60 });
  var table = readTable_("Plans");
  var row = findObjectBy_(table, "ID", planId);
  if (!row) {
    // Accept a plan name for convenience, but always resolve to one record.
    row = findObjectBy_(table, "Plan Name", body.planId || body.id);
  }
  if (!row) throw nwgError_("NOT_FOUND", "Plan not found.");
  var before = publicPlan_(row);
  var merged = {
    name: body.name !== undefined ? body.name : row["Plan Name"],
    durationDays: body.durationDays !== undefined ? body.durationDays : row["Duration (Days)"],
    price: body.price !== undefined ? body.price : row.Price,
    active: body.active !== undefined ? body.active : parseBool_(row.Active, true),
    description: body.description !== undefined ? body.description : row.Description,
  };
  var input = validatePlanInput_(merged, row);
  assertPlanNameUnique_(input.name, row.__row);
  var isRename = String(row["Plan Name"]) !== input.name;
  if (isRename) {
    renamePlanEverywhere_(row["Plan Name"], input.name);
  }
  row["Plan Name"] = input.name;
  row["Duration (Days)"] = input.durationDays;
  row.Price = input.price;
  row.Active = input.active ? "Yes" : "No";
  row.Description = input.description;
  row["Updated At"] = new Date();
  updateObject_("Plans", row);
  logAuditInternal_(auth.admin, "update_plan", "Plans", planId, before, publicPlan_(row), "Success", {});
  return { plan: publicPlan_(row) };
}

function renamePlanEverywhere_(oldName, newName) {
  var tables = ["Members", "Memberships"];
  for (var t = 0; t < tables.length; t++) {
    var table = readTable_(tables[t]);
    var header = tables[t] === "Members" ? "Current Plan" : "Plan";
    for (var i = 0; i < table.objects.length; i++) {
      var row = table.objects[i];
      if (String(row[header] || "").trim().toLowerCase() !== String(oldName).trim().toLowerCase()) continue;
      row[header] = newName;
      updateObject_(tables[t], row);
    }
  }
}

function getPlanByNameOrId_(planRef) {
  var ref = String(planRef || "").trim();
  if (!ref) throw nwgError_("VALIDATION_ERROR", "A plan is required.", { field: "planId" });
  var table = readTable_("Plans");
  var row = findObjectBy_(table, "ID", ref) || findObjectBy_(table, "Plan Name", ref);
  if (!row) throw nwgError_("VALIDATION_ERROR", "The selected plan no longer exists. Refresh the plan list.", { field: "planId" });
  if (!parseBool_(row.Active, true)) {
    throw nwgError_("VALIDATION_ERROR", "The plan \"" + row["Plan Name"] + "\" is inactive. Choose an active plan or reactivate it in Plans.", { field: "planId" });
  }
  return row;
}
