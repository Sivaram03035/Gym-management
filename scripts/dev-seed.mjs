/**
 * Development seed. Builds a realistic dataset by driving the REAL Apps Script
 * backend through the local mock. This is only for local development and demos;
 * production data always lives in Google Sheets.
 *
 * Credentials below are development-only and must never be used in production.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHarness, emptyState } from "./mock.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const DEV_OWNER = {
  fullName: "Gym Owner",
  email: "owner@newwarriors.gym",
  password: "Warriors#Gym2026",
};

export const DEV_ADMIN = {
  fullName: "Front Desk",
  email: "desk@newwarriors.gym",
  password: "Reception#Gym26",
};

export const DEV_SETUP_TOKEN = "NWG-DEV-SETUP-TOKEN-2026";

export const DEFAULT_STATE_FILE = path.join(__dirname, ".dev-state.json");

function isoDate(offsetDays = 0) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays, 12, 0, 0, 0);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function must(res, label) {
  if (!res || res.success !== true) {
    throw new Error(`Seed step failed (${label}): ${JSON.stringify(res && res.error)}`);
  }
  return res.data;
}

function setPlan(h, token, name, price, description) {
  const plans = must(h.call("getPlans", {}, token), "getPlans").items;
  const plan = plans.find((p) => p.name === name);
  if (!plan) throw new Error(`Plan ${name} missing`);
  must(
    h.call(
      "updatePlan",
      {
        planId: plan.id,
        name: plan.name,
        durationDays: plan.durationDays,
        price,
        active: true,
        description: description || plan.description,
      },
      token
    ),
    `price ${name}`
  );
}

function createMember(h, token, data) {
  return must(h.call("createMember", data, token), `member ${data.fullName}`);
}

function createExpense(h, token, data) {
  return must(h.call("createExpense", data, token), `expense ${data.description}`);
}

export function seedState(file = DEFAULT_STATE_FILE, options = {}) {
  if (fs.existsSync(file) && !options.force) {
    return { created: false, file };
  }
  const h = createHarness({
    state: emptyState(),
    seedProps: { SETUP_TOKEN: DEV_SETUP_TOKEN, PASSWORD_ITERATIONS: "1500" },
  });

  const boot = must(
    h.call("bootstrap", {
      setupToken: DEV_SETUP_TOKEN,
      fullName: DEV_OWNER.fullName,
      email: DEV_OWNER.email,
      password: DEV_OWNER.password,
    }),
    "bootstrap"
  );
  const token = boot.token;

  setPlan(h, token, "Monthly", 1500, "One month of unlimited training.");
  setPlan(h, token, "Quarterly", 4000, "Three months. Save ₹500.");
  setPlan(h, token, "Half-Yearly", 7000, "Six months. Best value for regulars.");
  setPlan(h, token, "Yearly", 12000, "Twelve months. Two free months.");
  setPlan(h, token, "Custom", 0, "Short-term pass with a custom duration and price.");

  must(
    h.call(
      "createAdmin",
      {
        fullName: DEV_ADMIN.fullName,
        email: DEV_ADMIN.email,
        role: "Admin",
        password: "Welcome#2026x",
        permissions: ["members", "memberships", "invoices", "payments", "expenses", "reminders"],
      },
      token
    ),
    "createAdmin"
  );
  // New admins must change their temporary password on first sign-in.
  const deskLogin = must(
    h.call("login", { email: DEV_ADMIN.email, password: "Welcome#2026x" }),
    "dev admin login"
  );
  must(
    h.call(
      "changePassword",
      { currentPassword: "Welcome#2026x", newPassword: DEV_ADMIN.password },
      deskLogin.token
    ),
    "dev admin password change"
  );
  must(h.call("logout", {}, deskLogin.token), "dev admin logout");

  // A snapshot of a small neighbourhood gym.
  createMember(h, token, {
    fullName: "Arun Kumar",
    gender: "Male",
    phone: "9876500001",
    whatsappNumber: "919876500001",
    whatsappConsent: true,
    address: "Main Road, Devathanappatti",
    joiningDate: isoDate(-160),
    emergencyContact: "9876500099",
    notes: "Prefers early morning sessions.",
    initialMembership: { planId: "Monthly", startDate: isoDate(-160), amountPaid: 1500, paymentMethod: "Cash" },
  });

  createMember(h, token, {
    fullName: "Priya Sharma",
    gender: "Female",
    phone: "9876500002",
    whatsappConsent: true,
    address: "Near GH, Devathanappatti",
    joiningDate: isoDate(-210),
    initialMembership: {
      planId: "Quarterly",
      startDate: isoDate(-210),
      discount: 200,
      amountPaid: 2000,
      paymentMethod: "UPI",
      transactionReference: "UPI-88213",
    },
  });

  createMember(h, token, {
    fullName: "Karthik Raja",
    gender: "Male",
    phone: "9876500003",
    whatsappConsent: true,
    address: "Bazaar Street",
    joiningDate: isoDate(-24),
    initialMembership: { planId: "Monthly", startDate: isoDate(-24), amountPaid: 500, paymentMethod: "Cash" },
  });

  createMember(h, token, {
    fullName: "Divya Meenakshi",
    gender: "Female",
    phone: "9876500004",
    whatsappConsent: true,
    address: "Kamaraj Nagar",
    joiningDate: isoDate(-7),
    initialMembership: { planId: "Monthly", startDate: isoDate(-7), amountPaid: 1500, paymentMethod: "UPI" },
  });

  createMember(h, token, {
    fullName: "Suresh Pandian",
    gender: "Male",
    phone: "9876500005",
    whatsappConsent: false,
    address: "Theni Road",
    joiningDate: isoDate(-65),
    initialMembership: { planId: "Quarterly", startDate: isoDate(-65), amountPaid: 4000, paymentMethod: "Card" },
  });

  createMember(h, token, {
    fullName: "Meena Kumari",
    gender: "Female",
    phone: "9876500006",
    whatsappConsent: true,
    address: "College Road",
    joiningDate: isoDate(-30),
    initialMembership: { planId: "Half-Yearly", startDate: isoDate(-30), amountPaid: 7000, paymentMethod: "Cash" },
  });

  createMember(h, token, {
    fullName: "Vijay Anand",
    gender: "Male",
    phone: "9876500007",
    whatsappConsent: true,
    address: "Periyakulam Road",
    joiningDate: isoDate(-430),
    initialMembership: { planId: "Monthly", startDate: isoDate(-430), amountPaid: 1500, paymentMethod: "Cash" },
  });

  createMember(h, token, {
    fullName: "Anitha Rani",
    gender: "Female",
    phone: "9876500008",
    whatsappConsent: false,
    address: "Gandhi Nagar",
    joiningDate: isoDate(-3),
    initialMembership: { planId: "Monthly", startDate: isoDate(-3), amountPaid: 0 },
  });

  createMember(h, token, {
    fullName: "Rahul Verma",
    gender: "Male",
    phone: "9876500009",
    whatsappConsent: true,
    address: "Bus Stand Road",
    joiningDate: isoDate(-90),
    initialMembership: { planId: "Yearly", startDate: isoDate(-90), discount: 1000, amountPaid: 6000, paymentMethod: "UPI" },
  });

  createMember(h, token, {
    fullName: "Lakshmi Priya",
    gender: "Female",
    phone: "9876500010",
    whatsappConsent: true,
    address: "Hospital Road",
    joiningDate: isoDate(-1),
    initialMembership: { planId: "Monthly", startDate: isoDate(-1), amountPaid: 1500, paymentMethod: "Cash" },
  });

  const expenses = [
    { date: isoDate(-2), category: "Rent", amount: 15000, method: "Bank Transfer", description: "Gym premises rent" },
    { date: isoDate(-5), category: "Electricity", amount: 3200, method: "UPI", description: "TNEB bill" },
    { date: isoDate(-9), category: "Staff Salary", amount: 22000, method: "Bank Transfer", description: "Trainer and front desk salary" },
    { date: isoDate(-14), category: "Maintenance", amount: 1800, method: "Cash", description: "Treadmill belt service" },
    { date: isoDate(-20), category: "Cleaning", amount: 950, method: "Cash", description: "Cleaning supplies" },
  ];
  expenses.forEach((e) => createExpense(h, token, e));

  // One manual reminder confirmed as sent, one merely opened: the log must show
  // the difference honestly.
  const members = must(h.call("getMembers", { pageSize: 100 }, token), "members").items;
  const karthik = members.find((m) => m.fullName === "Karthik Raja");
  const anitha = members.find((m) => m.fullName === "Anitha Rani");
  if (karthik) {
    const opened = must(
      h.call("sendManualWhatsAppLink", { memberId: karthik.memberId, reminderType: "Expiry" }, token),
      "reminder karthik"
    );
    must(h.call("confirmManualReminder", { logId: opened.logId }, token), "confirm reminder");
  }
  if (anitha) {
    must(h.call("sendManualWhatsAppLink", { memberId: anitha.memberId, reminderType: "Payment" }, token), "reminder anitha");
  }

  must(
    h.call("updateSettings", {
      settings: {
        gym_phone: "9876543210",
        default_tax_percent: "0",
        reminder_days_before: "5,2,0",
        reminder_days_after: "3",
      },
    }, token),
    "settings"
  );

  h.save(file);
  return { created: true, file, owner: DEV_OWNER, admin: DEV_ADMIN };
}

/** CLI: node scripts/dev-seed.mjs [--force] [file] */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const force = process.argv.includes("--force");
  const file = process.argv.find((a) => a.endsWith(".json")) || DEFAULT_STATE_FILE;
  const result = seedState(file, { force });
  console.log(JSON.stringify(result, null, 2));
}
