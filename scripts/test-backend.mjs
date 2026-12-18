/**
 * Backend API tests. These execute the real Apps Script files against the
 * local mock services, so validation, permissions, billing and migration logic
 * are tested without touching a live Google account.
 *
 * Run: node --test scripts/test-backend.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { createHarness, emptyState } from "./mock.mjs";

const OWNER = {
  fullName: "Gym Owner",
  email: "owner@newwarriors.test",
  password: "Warriors#Gym2026",
};

function isoDate(offsetDays = 0) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays, 12, 0, 0, 0);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function bootstrap(options = {}) {
  const harness = createHarness({
    state: options.state || emptyState(),
    seedProps: { SETUP_TOKEN: "setup-secret-token", PASSWORD_ITERATIONS: "1500" },
    whatsapp: options.whatsapp,
  });
  const result = harness.call("bootstrap", { setupToken: "setup-secret-token", ...OWNER });
  assert.equal(result.success, true, JSON.stringify(result.error));
  return { h: harness, token: result.data.token, user: result.data.user };
}

function callOk(h, token, action, body = {}) {
  const res = h.call(action, body, token);
  assert.equal(res.success, true, `${action} failed: ${JSON.stringify(res.error)}`);
  return res.data;
}

function callErr(h, token, action, body = {}, codes = null) {
  const res = h.call(action, body, token);
  assert.equal(res.success, false, `${action} unexpectedly succeeded: ${JSON.stringify(res.data)}`);
  if (codes) {
    const list = Array.isArray(codes) ? codes : [codes];
    if (!list.includes(res.error.code)) {
      const errors = h.logs.filter((entry) => entry[0] === "error").map((entry) => entry[1]);
      assert.fail(`expected ${list.join("/")} got ${res.error.code}: ${res.error.message}\n${errors.join("\n")}`);
    }
  }
  return res.error;
}

function setPlanPrice(h, token, name, price, durationDays) {
  const plans = callOk(h, token, "getPlans", {});
  const plan = plans.items.find((p) => p.name === name);
  assert.ok(plan, `plan ${name} exists`);
  return callOk(h, token, "updatePlan", {
    planId: plan.id,
    name: plan.name,
    durationDays: durationDays === undefined ? plan.durationDays : durationDays,
    price,
    active: true,
    description: plan.description,
  }).plan;
}

test("bootstrap, login, session and logout", () => {
  const h = createHarness({ seedProps: { SETUP_TOKEN: "setup-secret-token", PASSWORD_ITERATIONS: "1500" } });
  const health = h.get();
  assert.equal(health.success, true);
  assert.equal(health.data.status, "ok");

  const status = h.get({ action: "authStatus" });
  assert.equal(status.data.needsBootstrap, true);
  assert.equal(status.data.setupConfigured, true);

  const boot = h.call("bootstrap", { setupToken: "setup-secret-token", ...OWNER });
  assert.equal(boot.success, true);
  assert.equal(boot.data.user.role, "Super Admin");
  assert.equal(h.state.props.SETUP_TOKEN, undefined);
  assert.equal(h.state.spreadsheet.sheets.Members !== undefined, true);
  assert.equal(h.get({ action: "authStatus" }).data.needsBootstrap, false);

  assert.equal(h.call("bootstrap", { setupToken: "setup-secret-token", ...OWNER }).success, false);

  callErr(h, null, "login", { email: OWNER.email, password: "wrong-password" }, "INVALID_CREDENTIALS");
  const login = callOk(h, null, "login", { email: OWNER.email, password: OWNER.password });
  assert.ok(login.token.length > 40);
  const me = callOk(h, login.token, "me");
  assert.equal(me.user.email, OWNER.email);

  callOk(h, login.token, "logout");
  callErr(h, login.token, "me", {}, ["UNAUTHENTICATED", "SESSION_EXPIRED"]);
});

test("plans, settings validation and default pricing", () => {
  const { h, token } = bootstrap();
  const plans = callOk(h, token, "getPlans", {});
  assert.equal(plans.items.length, 5);
  assert.ok(plans.items.every((p) => p.price === 0));
  assert.equal(plans.summary.needsPricing, 4);

  const monthly = setPlanPrice(h, token, "Monthly", 1500);
  assert.equal(monthly.price, 1500);

  callErr(h, token, "updatePlan", { planId: monthly.id, name: "Monthly", durationDays: 90, price: 1500, active: true }, "VALIDATION_ERROR");
  callErr(h, token, "updatePlan", { planId: monthly.id, name: "Quarterly", durationDays: 30, price: 1500, active: true }, "DUPLICATE");

  const settings = callOk(h, token, "getSettings");
  assert.equal(settings.settings.gym_name, "New Warriors Gym & Fitness Zone");
  assert.equal(settings.settings.currency, "INR");
  const updated = callOk(h, token, "updateSettings", {
    settings: { gym_phone: "9876543210", default_tax_percent: "0", reminder_days_before: "5,2,0" },
  });
  assert.equal(updated.settings.gym_phone, "9876543210");
  callErr(h, token, "updateSettings", { settings: { nope: "x" } }, "VALIDATION_ERROR");
  callErr(h, token, "updateSettings", { settings: { timezone: "Not/AZone" } }, "VALIDATION_ERROR");
});

test("members, memberships, invoices and payments end to end", () => {
  const { h, token } = bootstrap();
  setPlanPrice(h, token, "Monthly", 1500);
  setPlanPrice(h, token, "Quarterly", 4000);

  // Member without a membership starts Inactive.
  const created = callOk(h, token, "createMember", {
    fullName: "Arun Kumar",
    gender: "Male",
    phone: "9876500001",
    address: "Devathanappatti",
    joiningDate: isoDate(-10),
    whatsappConsent: true,
    emergencyContact: "9876500099",
  });
  assert.equal(created.member.status, "Inactive");
  assert.match(created.member.memberId, /^NWG-\d{4}$/);
  callErr(h, token, "createMember", { fullName: "Duplicate", gender: "Male", phone: "9876500001" }, "DUPLICATE");

  const updated = callOk(h, token, "updateMember", { memberId: created.member.memberId, fullName: "Arun Kumar S", notes: "Prefers evening" });
  assert.equal(updated.member.fullName, "Arun Kumar S");

  // Member with a first membership and full payment in one flow.
  const withMembership = callOk(h, token, "createMember", {
    fullName: "Priya Sharma",
    gender: "Female",
    phone: "9876500002",
    whatsappConsent: true,
    joiningDate: isoDate(-5),
    initialMembership: {
      planId: "Monthly",
      startDate: isoDate(-5),
      discount: 100,
      amountPaid: 1400,
      paymentMethod: "Cash",
    },
  });
  assert.equal(withMembership.member.status, "Active");
  assert.equal(withMembership.member.currentPlan, "Monthly");
  assert.equal(withMembership.membership.netAmount, 1400);
  assert.equal(withMembership.invoice.total, 1400);
  assert.equal(withMembership.invoice.paymentStatus, "Paid");
  assert.equal(withMembership.payment.amount, 1400);

  // Overlapping membership is rejected.
  callErr(h, token, "createMembership", {
    memberId: withMembership.member.memberId,
    planId: "Monthly",
    startDate: isoDate(-5),
  }, "CONFLICT");

  // Renewal starts the day after the current end and links history.
  const renewed = callOk(h, token, "renewMembership", {
    memberId: withMembership.member.memberId,
    planId: "Quarterly",
    amountPaid: 2000,
    paymentMethod: "UPI",
    transactionReference: "UPI-12345",
  });
  assert.equal(renewed.membership.type, "Renewal");
  assert.equal(renewed.membership.previousMembershipId, withMembership.membership.membershipId);
  assert.equal(renewed.membership.startDate, isoDate(25)); // monthly start -5 => end +24, renewal +25
  assert.equal(renewed.invoice.paymentStatus, "Partial");
  assert.equal(renewed.invoice.balance, 2000);

  // Duplicate renewal is blocked.
  callErr(h, token, "renewMembership", { memberId: withMembership.member.memberId, planId: "Quarterly" }, "CONFLICT");

  // Old membership rows are untouched.
  const profile = callOk(h, token, "getMemberById", { memberId: withMembership.member.memberId });
  assert.equal(profile.memberships.length, 2);
  const original = profile.memberships.find((m) => m.membershipId === withMembership.membership.membershipId);
  assert.equal(original.endDate, isoDate(24));
  assert.equal(profile.totals.billed, 5400);
  assert.equal(profile.totals.paid, 3400);
  assert.equal(profile.totals.outstanding, 2000);

  // Extension creates another linked row with a prorated price.
  const extended = callOk(h, token, "extendMembership", {
    membershipId: renewed.membership.membershipId,
    days: 10,
  });
  assert.equal(extended.membership.type, "Extension");
  assert.equal(extended.membership.previousMembershipId, renewed.membership.membershipId);
  assert.equal(extended.membership.planPrice, 444.44);
  assert.equal(extended.invoice.paymentStatus, "Unpaid");
  callErr(h, token, "extendMembership", { membershipId: renewed.membership.membershipId, days: 5 }, "CONFLICT");

  // Partial then full payment on the renewal invoice.
  const partial = callOk(h, token, "createPayment", {
    invoiceNumber: renewed.invoice.invoiceNumber,
    amount: 500,
    method: "Cash",
  });
  assert.equal(partial.invoice.paymentStatus, "Partial");
  assert.equal(partial.invoice.balance, 1500);
  callErr(h, token, "createPayment", { invoiceNumber: renewed.invoice.invoiceNumber, amount: 99999, method: "Cash" }, "VALIDATION_ERROR");
  const full = callOk(h, token, "createPayment", {
    invoiceNumber: renewed.invoice.invoiceNumber,
    amount: 1500,
    method: "Card",
    reference: "CARD-99",
  });
  assert.equal(full.invoice.paymentStatus, "Paid");
  assert.equal(full.invoice.balance, 0);

  // Cancel extension keeps history and recalculates the member expiry.
  const cancelled = callOk(h, token, "cancelMembership", {
    membershipId: extended.membership.membershipId,
    reason: "Customer changed plans",
  });
  assert.equal(cancelled.membership.status, "Cancelled");
  const after = callOk(h, token, "getMemberById", { memberId: withMembership.member.memberId });
  assert.equal(after.member.expiryDate, renewed.membership.endDate);
  callErr(h, token, "cancelMembership", { membershipId: extended.membership.membershipId, reason: "again" }, "CONFLICT");

  // Search and filters.
  const list = callOk(h, token, "getMembers", { search: "priya" });
  assert.equal(list.items.length, 1);
  assert.equal(list.summary.active, 1);

  // Invoices and payments lists.
  const invoices = callOk(h, token, "getInvoices", { search: "INV" });
  assert.ok(invoices.items.length >= 3);
  assert.equal(invoices.summary.outstanding, 444.44);
  const payments = callOk(h, token, "getPayments", {});
  assert.equal(payments.summary.total, 5400);

  // Invoice details include payment history.
  const invoiceDetail = callOk(h, token, "getInvoiceById", { invoiceNumber: renewed.invoice.invoiceNumber });
  assert.equal(invoiceDetail.invoice.payments.length, 3);
  assert.equal(invoiceDetail.member.fullName, "Priya Sharma");
});

test("expenses, dashboard and reports", () => {
  const { h, token } = bootstrap();
  setPlanPrice(h, token, "Monthly", 1500);
  const member = callOk(h, token, "createMember", {
    fullName: "Karthik R",
    gender: "Male",
    phone: "9876500010",
    initialMembership: { planId: "Monthly", startDate: isoDate(-1), amountPaid: 1500, paymentMethod: "Cash" },
  }).member;

  const expense = callOk(h, token, "createExpense", {
    date: isoDate(0),
    category: "Electricity",
    amount: 500,
    method: "UPI",
    description: "EB bill",
  }).expense;
  assert.match(expense.expenseId, /^EXP-\d{4}$/);
  callErr(h, token, "createExpense", { date: isoDate(0), category: "Nope", amount: 10, method: "Cash", description: "x" }, "VALIDATION_ERROR");
  const edited = callOk(h, token, "updateExpense", { expenseId: expense.expenseId, amount: 550, description: "EB bill corrected" }).expense;
  assert.equal(edited.amount, 550);

  const dashboard = callOk(h, token, "getDashboard");
  assert.equal(dashboard.metrics.totalMembers, 1);
  assert.equal(dashboard.metrics.activeMembers, 1);
  assert.equal(dashboard.metrics.monthCollected, 1500);
  assert.equal(dashboard.metrics.monthExpenses, 550);
  assert.equal(dashboard.metrics.monthNet, 950);
  assert.equal(dashboard.charts.financial.length, 12);
  assert.ok(dashboard.upcomingExpiries.length >= 0);

  const financial = callOk(h, token, "getReports", { report: "financial", from: isoDate(-30), to: isoDate(0) });
  assert.equal(financial.report, "financial");
  assert.ok(financial.rows.length >= 1);
  assert.ok(financial.summary.find((s) => s.label === "Net (cash basis)").value.includes("950"));

  const membersReport = callOk(h, token, "getReports", { report: "members" });
  assert.equal(membersReport.rows.length, 1);
  assert.equal(membersReport.rows[0].memberId, member.memberId);

  const outstanding = callOk(h, token, "getReports", { report: "outstanding" });
  assert.equal(outstanding.summary[0].value, 0);

  callOk(h, token, "deleteExpense", { expenseId: expense.expenseId });
  const afterDelete = callOk(h, token, "getExpenses", {});
  assert.equal(afterDelete.items.length, 0);
});

test("manual WhatsApp reminders distinguish opened from confirmed sent", () => {
  const { h, token } = bootstrap();
  setPlanPrice(h, token, "Monthly", 1500);
  const member = callOk(h, token, "createMember", {
    fullName: "Divya M",
    gender: "Female",
    phone: "9876500020",
    whatsappConsent: true,
    initialMembership: { planId: "Monthly", startDate: isoDate(-24), amountPaid: 0 },
  }).member;

  const candidates = callOk(h, token, "getReminderCandidates", {});
  assert.ok(
    candidates.items.some((c) => c.memberId === member.memberId && c.type === "Expiry" && c.daysLeft === 5),
    JSON.stringify(candidates.counts)
  );

  const opened = callOk(h, token, "sendManualWhatsAppLink", { memberId: member.memberId, reminderType: "Expiry" });
  assert.equal(opened.status, "Opened");
  assert.match(opened.waLink, /^https:\/\/wa\.me\/91\d{10}\?text=/);

  let logs = callOk(h, token, "getReminderLogs", {});
  assert.equal(logs.items[0].status, "Opened");
  assert.equal(logs.summary.sent, 0);

  const confirmed = callOk(h, token, "confirmManualReminder", { logId: opened.logId });
  assert.equal(confirmed.log.status, "Sent");
  assert.equal(confirmed.log.confirmedBy, OWNER.fullName);

  logs = callOk(h, token, "getReminderLogs", {});
  assert.equal(logs.summary.sent, 1);
  callErr(h, token, "confirmManualReminder", { logId: opened.logId }, "CONFLICT");

  // Payment reminder uses the outstanding invoice.
  const payments = callOk(h, token, "getInvoices", { memberId: member.memberId });
  assert.equal(payments.items.length, 1);
  const payReminder = callOk(h, token, "sendManualWhatsAppLink", { memberId: member.memberId, reminderType: "Payment" });
  assert.match(payReminder.message, /outstanding balance/);
});

test("admin roles, permissions and last super admin protection", () => {
  const { h, token, user } = bootstrap();
  const created = callOk(h, token, "createAdmin", {
    fullName: "Front Desk",
    email: "desk@newwarriors.test",
    role: "Admin",
    password: "Reception#Gym26",
    permissions: ["members", "payments"],
  });
  assert.equal(created.admin.role, "Admin");
  assert.deepEqual(created.admin.permissions, ["members", "payments"]);

  const deskLogin = callOk(h, null, "login", { email: "desk@newwarriors.test", password: "Reception#Gym26" });
  callErr(h, deskLogin.token, "getMembers", {}, "PASSWORD_CHANGE_REQUIRED");

  callOk(h, deskLogin.token, "changePassword", { currentPassword: "Reception#Gym26", newPassword: "Counter#Gym2026" });
  callOk(h, deskLogin.token, "getMembers", {});
  callErr(h, deskLogin.token, "getReports", {}, "FORBIDDEN");
  callErr(h, deskLogin.token, "getExpenses", {}, "FORBIDDEN");
  callErr(h, deskLogin.token, "createPlan", { name: "Weekly", durationDays: 7, price: 500 }, "FORBIDDEN");

  // The only super admin cannot be disabled or demoted.
  callErr(h, token, "updateAdmin", { adminId: user.adminId, status: "Disabled" }, "CONFLICT");
  callErr(h, token, "updateAdmin", { adminId: user.adminId, role: "Admin" }, "CONFLICT");

  // Disabling an admin revokes their sessions.
  const desk = callOk(h, token, "getAdmins").items.find((a) => a.email === "desk@newwarriors.test");
  callOk(h, token, "updateAdmin", { adminId: desk.adminId, status: "Disabled" });
  callErr(h, deskLogin.token, "getMembers", {});
  callErr(h, null, "login", { email: "desk@newwarriors.test", password: "Counter#Gym2026" }, "FORBIDDEN");

  const audit = callOk(h, token, "getAuditLogs", { pageSize: 100 });
  assert.ok(audit.items.some((a) => a.action === "login"));
  assert.ok(audit.items.every((a) => !JSON.stringify(a).includes("Counter#Gym2026")));
});

test("idempotency keys prevent double writes", () => {
  const { h, token } = bootstrap();
  const body = {
    fullName: "Idempotent Member",
    gender: "Male",
    phone: "9876500030",
    requestKey: "req-unique-1",
  };
  const first = callOk(h, token, "createMember", body);
  const second = callOk(h, token, "createMember", body);
  assert.equal(second.member.memberId, first.member.memberId);
  const list = callOk(h, token, "getMembers", { search: "Idempotent" });
  assert.equal(list.items.length, 1);
});

function legacyState() {
  const state = emptyState();
  const rows = (arr, maxRows = 20, maxCols = 14) => ({ rows: arr, maxRows, maxCols });
  state.spreadsheet.sheets.Members = rows([
    ["NEW WARRIORS GYM & FITNESS ZONE", "", ""],
    ["Do not change the headers. One row per member.", "", ""],
    ["Member ID", "Full Name", "Gender", "Phone / WhatsApp", "Address", "Joining Date", "Current Plan", "Membership Start", "Expiry Date", "Status", "Emergency Contact", "Notes"],
    ["NWG-0001", "Arun Kumar", "Male", "9876500001", "Main Road", "2025-01-10", "Monthly", "2025-01-10", "2025-02-08", "Expired", "", "Old record"],
    ["", "", "", "", "", "", "", "", "", "", "", ""],
    ["NWG-0002", "Priya Sharma", "Female", "9876500002", "Near GH", "2025-03-01", "Quarterly", "2025-03-01", "2025-05-29", "Expired", "", ""],
  ]);
  state.spreadsheet.sheets.Plans = rows([
    ["PLAN MASTER", "", ""],
    ["Configure prices before selling plans", "", ""],
    ["Plan Name", "Duration (Days)", "Price (₹)", "Active?", "Description"],
    ["Monthly", 30, 0, "Yes", "Monthly plan"],
    ["Quarterly", 90, 0, "Yes", "3 months"],
    ["Half-Yearly", 180, 0, "Yes", "6 months"],
    ["Yearly", 365, 0, "Yes", "12 months"],
    ["Yearly", 365, 0, "Yes", "Duplicate row from template"],
  ]);
  state.spreadsheet.sheets.Memberships = rows([
    ["MEMBERSHIP HISTORY", "", ""],
    ["Never edit old rows", "", ""],
    ["Membership ID", "Member ID", "Plan Name", "Start Date", "End Date", "Plan Price (₹)", "Discount (₹)", "Net Amount (₹)", "Status", "Notes"],
    ["MS-0001", "NWG-0001", "Monthly", "2025-01-10", "2025-02-08", 1000, 0, 1000, "Expired", ""],
    ["MS-0002", "NWG-0002", "Quarterly", "2025-03-01", "2025-05-29", 2500, 100, 2400, "Expired", ""],
  ]);
  state.spreadsheet.sheets.Invoices = rows([
    ["INVOICE REGISTER", "", ""],
    ["Invoices are never deleted", "", ""],
    ["Invoice No.", "Invoice Date", "Member ID", "Membership ID", "Subtotal (₹)", "Discount (₹)", "Total (₹)", "Balance (₹)", "Payment Status", "Notes"],
    ["INV-2025-0001", "2025-01-10", "NWG-0001", "MS-0001", 1000, 0, 1000, 0, "Paid", ""],
    ["INV-2025-0002", "2025-03-01", "NWG-0002", "MS-0002", 2500, 100, 2400, 400, "Partial", ""],
  ]);
  state.spreadsheet.sheets.Payments = rows([
    ["PAYMENT REGISTER", "", ""],
    ["One row per receipt", "", ""],
    ["Payment ID", "Invoice No.", "Payment Date", "Amount (₹)", "Method", "Transaction Reference", "Received By", "Notes"],
    ["PAY-0001", "INV-2025-0001", "2025-01-10", 1000, "Cash", "", "Owner", ""],
    ["PAY-0002", "INV-2025-0002", "2025-03-01", 2000, "UPI", "UPI-OLD-1", "Owner", ""],
  ]);
  state.spreadsheet.sheets.Expenses = rows([
    ["EXPENSE REGISTER", "", ""],
    ["Record every cost", "", ""],
    ["Expense ID", "Date", "Category", "Amount (₹)", "Payment Method", "Description", "Recorded By"],
    ["EXP-0001", "2025-03-05", "Electricity", 1200, "Cash", "EB bill March", "Owner"],
  ]);
  state.spreadsheet.sheets["Reminder Log"] = rows([
    ["REMINDER LOG", "", ""],
    ["Manual and automatic attempts", "", ""],
    ["Log ID", "Member ID", "Member Name", "Phone", "Expiry Date", "Reminder Type", "Mode", "Status", "Sent At", "Message / Error Notes", "Consent Confirmed?"],
  ]);
  state.spreadsheet.sheets.Settings = rows([
    ["GYM SETTINGS", "", ""],
    ["Edit values in column B", "", ""],
    ["Setting", "Value", "Notes"],
    ["Gym Name", "New Warriors Gym & Fitness Zone", ""],
    ["Gym Type", "Unisex", ""],
    ["Address", "Near GH, Main Road, Devathanappatti", ""],
    ["Contact Number", "9876543210", ""],
    ["WhatsApp Country Code", "91", ""],
    ["Reminder Days Before Expiry", "5,2,0", ""],
    ["Reminder Days After Expiry", "3", ""],
    ["Reminder Send Time", "10:00 AM", ""],
    ["Timezone", "Asia/Kolkata", ""],
    ["Currency", "INR (₹)", ""],
    ["WhatsApp Mode", "Manual + Automatic", ""],
  ]);
  state.spreadsheet.sheets.Dashboard = rows([
    ["NEW WARRIORS GYM — DASHBOARD", "", ""],
    ["Old dashboard instructions", "", ""],
  ]);
  return state;
}

test("legacy workbook migration preserves data, aliases headers and flags anomalies", () => {
  const h = createHarness({ state: legacyState(), seedProps: { PASSWORD_ITERATIONS: "1500" } });

  const init = h.api.initializeDatabaseInternal_({});
  assert.equal(init.initialized, true);
  assert.ok(init.sheetsMigrated.length >= 6, JSON.stringify(init.sheetsMigrated));

  const members = h.api.readTable_("Members");
  assert.deepEqual(members.headers.slice(0, 5), ["ID", "Member ID", "Full Name", "Gender", "Phone"]);
  assert.equal(members.objects.length, 2);
  const arun = members.objects.find((m) => m["Member ID"] === "NWG-0001");
  assert.equal(arun["Full Name"], "Arun Kumar");
  assert.equal(arun.Phone, "9876500001");
  assert.equal(arun["WhatsApp Number"], "919876500001");
  assert.ok(arun.ID);
  assert.equal(arun["Deleted At"], "");

  const plans = h.api.readTable_("Plans");
  const yearly = plans.objects.filter((p) => String(p["Plan Name"]).toLowerCase() === "yearly");
  assert.equal(yearly.length, 1, "duplicate Yearly row moved to issues, not duplicated");
  assert.equal(plans.objects.length, 5);

  const payments = h.api.readTable_("Payments");
  assert.equal(payments.objects.length, 2);
  assert.ok(payments.objects.every((p) => p.ID));

  const invoices = h.api.readTable_("Invoices");
  const partial = invoices.objects.find((i) => i["Invoice Number"] === "INV-2025-0002");
  assert.equal(partial.Tax, 0);
  assert.equal(partial["Paid Amount"], 2000);
  assert.equal(partial.Balance, 400);
  assert.equal(partial["Payment Status"], "Partial");

  const settings = h.api.readSettings_().values;
  assert.equal(settings.gym_name, "New Warriors Gym & Fitness Zone");
  assert.equal(settings.currency, "INR");
  assert.equal(settings.whatsapp_mode, "both");
  assert.equal(settings.reminder_send_hour, "10");
  assert.equal(settings.reminder_days_before, "0,2,5");

  const guide = h.api.readTable_("Guide");
  assert.ok(guide.objects.some((g) => String(g.Section).includes("LEGACY")));

  const issues = h.api.readTable_("_Migration Issues");
  assert.ok(issues.objects.length >= 1);
  assert.ok(issues.objects.some((i) => i.Sheet === "Plans" && String(i.Reason).toLowerCase().includes("duplicate")));

  assert.ok(h.api.readTable_("Dashboard").objects.length > 0);
  assert.ok(h.state.spreadsheet.sheets.Admins);
  assert.ok(h.state.spreadsheet.sheets.Sessions);

  // Re-running initialization must not duplicate or lose records.
  const second = h.api.initializeDatabaseInternal_({});
  assert.equal(second.initialized, true);
  assert.equal(h.api.readTable_("Members").objects.length, 2);
  assert.equal(h.api.readTable_("Plans").objects.length, 5);
  assert.equal(h.api.readTable_("Payments").objects.length, 2);
  assert.equal(h.api.readSettings_().values.gym_name, "New Warriors Gym & Fitness Zone");
});

test("automatic WhatsApp respects consent, mode and deduplication", () => {
  const { h, token } = bootstrap();
  setPlanPrice(h, token, "Monthly", 1000);
  // Consent given, expires in 5 days -> should be queued and sent.
  const withConsent = callOk(h, token, "createMember", {
    fullName: "Auto Consent",
    gender: "Male",
    phone: "9876500040",
    whatsappConsent: true,
    initialMembership: { planId: "Monthly", startDate: isoDate(-24), amountPaid: 0 },
  }).member;
  // No consent -> must be skipped.
  const noConsent = callOk(h, token, "createMember", {
    fullName: "No Consent",
    gender: "Female",
    phone: "9876500041",
    whatsappConsent: false,
    initialMembership: { planId: "Monthly", startDate: isoDate(-24), amountPaid: 0 },
  }).member;

  // Not configured yet: automatic mode must refuse.
  callOk(h, token, "updateSettings", { settings: { whatsapp_mode: "automatic", reminder_send_hour: "0" } });
  let run = callOk(h, token, "processScheduledReminders", { force: true });
  assert.equal(run.skipped, true);

  callOk(h, token, "updateWhatsAppConfig", {
    phoneNumberId: "1234567890",
    apiVersion: "v23.0",
    accessToken: "EAAG-mock-token-for-tests-only-123456",
    mode: "automatic",
  });
  run = callOk(h, token, "processScheduledReminders", { force: true });
  assert.equal(run.failed, 0, JSON.stringify(run.errors));
  assert.ok(run.sent >= 1);
  assert.ok(run.skippedConsent >= 1);

  const logs = callOk(h, token, "getReminderLogs", {});
  const sent = logs.items.filter((r) => r.status === "Sent");
  const skipped = logs.items.filter((r) => r.status === "Skipped");
  assert.ok(sent.some((r) => r.memberId === withConsent.memberId && r.mode === "Automatic"));
  assert.ok(skipped.some((r) => r.memberId === noConsent.memberId));

  // Second run must not resend the same reminder.
  const again = callOk(h, token, "processScheduledReminders", { force: true });
  assert.equal(again.sent, 0);
});

test("unconfigured API and forbidden actions are never faked", () => {
  const { h, token } = bootstrap();
  const dashboard = callOk(h, token, "getDashboard");
  assert.equal(dashboard.business.name, "New Warriors Gym & Fitness Zone");

  callErr(h, token, "sendTestWhatsApp", { phone: "9876500001" }, "CONFIG_ERROR");
  callErr(h, null, "getMembers", {}, "UNAUTHENTICATED");
  callErr(h, token, "doesNotExist", {}, "UNKNOWN_ACTION");
});
