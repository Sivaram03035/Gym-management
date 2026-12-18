
// ============================================================
// File: Config.gs
// ============================================================

/**
 * New Warriors Gym & Fitness Zone — configuration and database schema.
 *
 * All persistent business data lives in Google Sheets. Secrets (WhatsApp access
 * token, setup token) live only in Script Properties.
 */

const NWG_APP_NAME = "New Warriors Gym & Fitness Zone";
const NWG_APP_VERSION = "1.0.0";
const NWG_SCHEMA_VERSION = "2.0.0";

/** Canonical column order for every sheet. Migrations map legacy headers here. */
const NWG_SCHEMAS = {
  Dashboard: ["Metric", "Value", "Notes"],
  Members: [
    "ID",
    "Member ID",
    "Full Name",
    "Gender",
    "Phone",
    "WhatsApp Number",
    "Address",
    "Date of Birth",
    "Joining Date",
    "Current Plan",
    "Membership Start",
    "Expiry Date",
    "Status",
    "Emergency Contact",
    "Profile Image URL",
    "Notes",
    "WhatsApp Consent",
    "Consent Date",
    "Created At",
    "Updated At",
    "Deleted At",
  ],
  Plans: [
    "ID",
    "Plan Name",
    "Duration (Days)",
    "Price",
    "Active",
    "Description",
    "Created At",
    "Updated At",
  ],
  Memberships: [
    "ID",
    "Membership ID",
    "Member ID",
    "Plan",
    "Type",
    "Duration (Days)",
    "Start Date",
    "End Date",
    "Plan Price",
    "Discount",
    "Net Amount",
    "Status",
    "Previous Membership ID",
    "Notes",
    "Created At",
    "Cancelled At",
    "Cancellation Reason",
  ],
  Invoices: [
    "ID",
    "Invoice Number",
    "Invoice Date",
    "Member ID",
    "Membership ID",
    "Subtotal",
    "Discount",
    "Tax",
    "Total",
    "Paid Amount",
    "Balance",
    "Payment Status",
    "Notes",
    "Created At",
  ],
  Payments: [
    "ID",
    "Payment ID",
    "Invoice Number",
    "Member ID",
    "Payment Date",
    "Amount",
    "Payment Method",
    "Transaction Reference",
    "Received By",
    "Notes",
    "Created At",
  ],
  Expenses: [
    "ID",
    "Expense ID",
    "Expense Date",
    "Category",
    "Amount",
    "Payment Method",
    "Description",
    "Recorded By",
    "Created At",
    "Updated At",
    "Deleted At",
  ],
  "Reminder Log": [
    "ID",
    "Member ID",
    "Member Name",
    "WhatsApp Number",
    "Expiry Date",
    "Reminder Type",
    "Reminder Mode",
    "Message",
    "Status",
    "Sent At",
    "Consent",
    "Error Details",
    "Dedupe Key",
    "Provider Message ID",
    "Attempt Count",
    "Last Attempt At",
    "Created At",
    "Confirmed By",
  ],
  Admins: [
    "ID",
    "Admin ID",
    "Full Name",
    "Email",
    "Password Hash",
    "Role",
    "Status",
    "Permissions",
    "Must Change Password",
    "Created At",
    "Updated At",
    "Last Login At",
    "Failed Attempts",
    "Locked Until",
  ],
  Sessions: [
    "ID",
    "Session Hash",
    "Admin ID",
    "Admin Name",
    "Role",
    "Created At",
    "Expires At",
    "Last Seen At",
    "Revoked At",
  ],
  "Audit Log": [
    "ID",
    "Timestamp",
    "Admin ID",
    "Admin Name",
    "Action",
    "Module",
    "Record ID",
    "Previous Value",
    "New Value",
    "Result",
    "Details",
  ],
  Settings: ["Key", "Value", "Label", "Description", "Updated At", "Updated By"],
  "Request Keys": ["Request Key", "Action", "Admin ID", "Created At", "Response JSON"],
  "_Meta": ["Key", "Value"],
  "_Migration Issues": ["Sheet", "Row", "Reason", "Raw Data"],
  Guide: ["Section", "Guidance"],
};

/** Legacy header aliases (normalised lowercase) for workbook migration. */
const NWG_HEADER_ALIASES = {
  Members: {
    "Member ID": ["member id", "memberid", "member code"],
    "Full Name": ["full name", "name", "member name"],
    Gender: ["gender", "sex"],
    Phone: ["phone / whatsapp", "phone", "mobile", "contact number", "phone number"],
    "WhatsApp Number": ["whatsapp number", "whatsapp", "whatsapp no"],
    Address: ["address", "residence"],
    "Date of Birth": ["date of birth", "dob", "birth date"],
    "Joining Date": ["joining date", "join date", "date joined", "registration date"],
    "Current Plan": ["current plan", "plan", "membership plan"],
    "Membership Start": ["membership start", "start date", "plan start"],
    "Expiry Date": ["expiry date", "expires", "end date", "expiry"],
    Status: ["status", "member status"],
    "Emergency Contact": ["emergency contact", "emergency no", "emergency number"],
    "Profile Image URL": ["profile image url", "photo", "profile photo"],
    Notes: ["notes", "remarks"],
    "WhatsApp Consent": ["whatsapp consent", "consent", "consent confirmed?"],
    "Consent Date": ["consent date"],
    "Created At": ["created at", "created"],
    "Updated At": ["updated at", "updated"],
    "Deleted At": ["deleted at"],
  },
  Plans: {
    "Plan Name": ["plan name", "name", "plan"],
    "Duration (Days)": ["duration (days)", "duration", "days"],
    Price: ["price (₹)", "price", "amount", "fee", "plan price"],
    Active: ["active?", "active", "status"],
    Description: ["description", "details"],
    "Created At": ["created at"],
    "Updated At": ["updated at"],
  },
  Memberships: {
    "Membership ID": ["membership id", "membership no", "membership number"],
    "Member ID": ["member id", "member"],
    Plan: ["plan name", "plan", "current plan"],
    Type: ["type", "membership type"],
    "Duration (Days)": ["duration (days)", "duration", "days"],
    "Start Date": ["start date", "from", "from date"],
    "End Date": ["end date", "to", "to date", "expiry date"],
    "Plan Price": ["plan price (₹)", "plan price", "price", "amount"],
    Discount: ["discount (₹)", "discount"],
    "Net Amount": ["net amount (₹)", "net amount", "net"],
    Status: ["status"],
    "Previous Membership ID": ["previous membership id", "previous id"],
    Notes: ["notes", "remarks"],
    "Created At": ["created at"],
    "Cancelled At": ["cancelled at"],
    "Cancellation Reason": ["cancellation reason", "cancel reason"],
  },
  Invoices: {
    "Invoice Number": ["invoice no.", "invoice no", "invoice number", "invoice"],
    "Invoice Date": ["invoice date", "date"],
    "Member ID": ["member id", "member"],
    "Membership ID": ["membership id", "membership"],
    Subtotal: ["subtotal (₹)", "subtotal"],
    Discount: ["discount (₹)", "discount"],
    Tax: ["tax (₹)", "tax", "gst"],
    Total: ["total (₹)", "total", "net total"],
    "Paid Amount": ["paid amount (₹)", "paid amount", "paid"],
    Balance: ["balance (₹)", "balance", "balance due"],
    "Payment Status": ["payment status", "status"],
    Notes: ["notes", "remarks"],
    "Created At": ["created at"],
  },
  Payments: {
    "Payment ID": ["payment id", "payment no", "receipt no", "receipt number"],
    "Invoice Number": ["invoice no.", "invoice no", "invoice number", "invoice"],
    "Member ID": ["member id", "member"],
    "Payment Date": ["payment date", "date"],
    Amount: ["amount (₹)", "amount", "paid"],
    "Payment Method": ["method", "payment method", "mode"],
    "Transaction Reference": ["transaction reference", "reference", "txn ref", "transaction id"],
    "Received By": ["received by", "collected by"],
    Notes: ["notes", "remarks"],
    "Created At": ["created at"],
  },
  Expenses: {
    "Expense ID": ["expense id", "expense no"],
    "Expense Date": ["date", "expense date"],
    Category: ["category", "type"],
    Amount: ["amount (₹)", "amount", "cost"],
    "Payment Method": ["payment method", "method", "mode"],
    Description: ["description", "details"],
    "Recorded By": ["recorded by", "entered by", "staff"],
    "Created At": ["created at"],
    "Updated At": ["updated at"],
    "Deleted At": ["deleted at"],
  },
  "Reminder Log": {
    ID: ["log id", "id"],
    "Member ID": ["member id", "member"],
    "Member Name": ["member name", "name"],
    "WhatsApp Number": ["phone", "whatsapp number", "phone / whatsapp"],
    "Expiry Date": ["expiry date", "expires"],
    "Reminder Type": ["reminder type", "type"],
    "Reminder Mode": ["mode", "reminder mode"],
    Message: ["message", "message / error notes", "notes"],
    Status: ["status"],
    "Sent At": ["sent at", "sent"],
    Consent: ["consent confirmed?", "consent"],
    "Error Details": ["error details", "error", "message / error notes"],
    "Created At": ["created at"],
  },
  Settings: {
    Key: ["setting", "key"],
    Value: ["value"],
    Label: ["label"],
    Description: ["description"],
  },
};

/** Default membership plans. Prices intentionally start at 0 (configure in app). */
const NWG_DEFAULT_PLANS = [
  { name: "Monthly", days: 30, price: 0, description: "Monthly membership" },
  { name: "Quarterly", days: 90, price: 0, description: "3-month membership" },
  { name: "Half-Yearly", days: 180, price: 0, description: "6-month membership" },
  { name: "Yearly", days: 365, price: 0, description: "12-month membership" },
  { name: "Custom", days: 0, price: 0, description: "Custom duration — set days and price when creating a membership" },
];

const NWG_LEGACY_SETTING_KEYS = {
  "gym name": "gym_name",
  "gym type": "gym_type",
  address: "gym_address",
  "contact number": "gym_phone",
  "whatsapp country code": "whatsapp_country_code",
  "reminder days before expiry": "reminder_days_before",
  "reminder days after expiry": "reminder_days_after",
  "reminder send time": "reminder_send_hour",
  timezone: "timezone",
  currency: "currency",
  "whatsapp mode": "whatsapp_mode",
};

/**
 * Settings descriptor registry. `public` settings are returned to any signed-in
 * administrator; non-public settings are still harmless configuration, but are
 * shown only to super admins. Secrets are never stored in this registry.
 */
const NWG_SETTING_DEFS = [
  { key: "gym_name", value: NWG_APP_NAME, label: "Gym name", group: "business", type: "string", maxLength: 120, public: true, required: true },
  { key: "gym_type", value: "Unisex", label: "Gym type", group: "business", type: "string", maxLength: 60, public: true },
  { key: "gym_address", value: "Near GH, Main Road, Devathanappatti", label: "Address", group: "business", type: "string", maxLength: 300, public: true },
  { key: "gym_phone", value: "9876543210", label: "Contact number", group: "business", type: "string", maxLength: 20, public: true },
  { key: "gym_email", value: "", label: "Email", group: "business", type: "string", maxLength: 120, public: true },
  { key: "gym_upi", value: "", label: "UPI ID (for invoices)", group: "business", type: "string", maxLength: 120, public: true },
  { key: "currency", value: "INR", label: "Currency code", group: "business", type: "string", maxLength: 3, public: true, required: true },
  { key: "currency_symbol", value: "₹", label: "Currency symbol", group: "business", type: "string", maxLength: 4, public: true, required: true },
  { key: "timezone", value: "Asia/Kolkata", label: "Timezone", group: "business", type: "string", maxLength: 60, public: true, required: true },
  { key: "invoice_prefix", value: "INV", label: "Invoice prefix", group: "business", type: "string", maxLength: 12, public: true, required: true },
  { key: "member_id_prefix", value: "NWG", label: "Member ID prefix", group: "business", type: "string", maxLength: 12, public: true, required: true },
  { key: "invoice_footer", value: "Thank you for training with us. Stay strong!", label: "Invoice footer", group: "business", type: "string", maxLength: 300, public: true },
  { key: "dashboard_expiring_days", value: "5", label: "Dashboard expiring window (days)", group: "business", type: "int", min: 1, max: 60, public: true },

  { key: "reminder_days_before", value: "5,2,0", label: "Days before expiry", group: "reminders", type: "dayList", public: true },
  { key: "reminder_on_expiry", value: "true", label: "Reminder on expiry date", group: "reminders", type: "bool", public: true },
  { key: "reminder_days_after", value: "3", label: "Days after expiry", group: "reminders", type: "dayList", public: true },
  { key: "reminder_send_hour", value: "10", label: "Reminder send hour (24h)", group: "reminders", type: "int", min: 0, max: 23, public: true },
  { key: "reminder_require_consent", value: "true", label: "Require WhatsApp consent for automatic reminders", group: "reminders", type: "bool", public: true },
  { key: "reminder_retry_limit", value: "3", label: "Automatic reminder retry limit", group: "reminders", type: "int", min: 0, max: 10, public: true },
  { key: "reminder_daily_limit", value: "50", label: "Maximum automatic messages per run", group: "reminders", type: "int", min: 1, max: 500, public: true },
  { key: "reminder_last_run_at", value: "", label: "Last reminder run", group: "reminders", type: "string", maxLength: 40, public: true, system: true },
  { key: "reminder_last_result", value: "", label: "Last reminder result", group: "reminders", type: "string", maxLength: 1000, public: true, system: true },

  { key: "whatsapp_mode", value: "manual", label: "WhatsApp mode", group: "whatsapp", type: "enum", options: ["manual", "automatic", "both"], public: true },
  { key: "whatsapp_country_code", value: "91", label: "Default WhatsApp country code", group: "whatsapp", type: "string", maxLength: 4, public: true },
  { key: "whatsapp_api_version", value: "v23.0", label: "Meta API version", group: "whatsapp", type: "string", maxLength: 12, public: true },
  { key: "whatsapp_phone_number_id", value: "", label: "WhatsApp phone number ID", group: "whatsapp", type: "string", maxLength: 60, public: true },
  { key: "whatsapp_template_expiry", value: "membership_expiry_reminder", label: "Expiry template name", group: "whatsapp", type: "string", maxLength: 120, public: true },
  { key: "whatsapp_template_payment", value: "payment_reminder", label: "Payment template name", group: "whatsapp", type: "string", maxLength: 120, public: true },
  { key: "whatsapp_template_language", value: "en", label: "Template language code", group: "whatsapp", type: "string", maxLength: 20, public: true },

  { key: "default_tax_percent", value: "0", label: "Default tax percent", group: "billing", type: "number", min: 0, max: 100, public: true },
  { key: "allow_advance_payments", value: "false", label: "Allow payments above outstanding balance", group: "billing", type: "bool", public: true },
  { key: "membership_expiry_grace_days", value: "0", label: "Membership grace days", group: "billing", type: "int", min: 0, max: 30, public: true },

  { key: "session_hours", value: "12", label: "Session lifetime (hours)", group: "security", type: "int", min: 1, max: 72, public: false },
  { key: "password_min_length", value: "10", label: "Minimum password length", group: "security", type: "int", min: 8, max: 64, public: false },
  { key: "login_max_attempts", value: "5", label: "Login attempts before lockout", group: "security", type: "int", min: 3, max: 20, public: false },
  { key: "login_lock_minutes", value: "15", label: "Lockout minutes", group: "security", type: "int", min: 1, max: 120, public: false },

  { key: "backup_enabled", value: "true", label: "Daily Google Drive backup", group: "backup", type: "bool", public: false },
  { key: "backup_retention_days", value: "14", label: "Backup retention (days)", group: "backup", type: "int", min: 1, max: 365, public: false },
  { key: "last_backup_at", value: "", label: "Last backup", group: "backup", type: "string", maxLength: 40, public: false, system: true },
  { key: "last_backup_file", value: "", label: "Last backup file", group: "backup", type: "string", maxLength: 300, public: false, system: true },
  { key: "last_backup_url", value: "", label: "Last backup URL", group: "backup", type: "string", maxLength: 500, public: false, system: true },
  { key: "schema_version", value: NWG_SCHEMA_VERSION, label: "Schema version", group: "system", type: "string", maxLength: 20, public: false, system: true },
];

const NWG_GENDERS = ["Male", "Female", "Other"];
const NWG_PAYMENT_METHODS = ["Cash", "UPI", "Card", "Bank Transfer", "Other"];
const NWG_EXPENSE_CATEGORIES = [
  "Electricity",
  "Rent",
  "Equipment",
  "Maintenance",
  "Staff Salary",
  "Cleaning",
  "Water",
  "Other",
];
const NWG_MEMBERSHIP_TYPES = ["New", "Renewal", "Extension"];
const NWG_PAYMENT_STATUSES = ["Unpaid", "Partial", "Paid"];
const NWG_MEMBER_STATUSES = ["Active", "Expired", "Inactive", "Cancelled", "Deleted"];
const NWG_REMINDER_STATUSES = ["Opened", "Queued", "Sent", "Delivered", "Read", "Failed", "Skipped"];
const NWG_REMINDER_MODES = ["Manual", "Automatic"];
const NWG_MAX_PAGE_SIZE = 5000;
const NWG_PBKDF2_DEFAULT_ITERATIONS = 12000;
const NWG_REMINDER_RETRY_MINUTES = 60;
const NWG_MIGRATION_ISSUES_SHEET = "_Migration Issues";
const NWG_META_SHEET = "_Meta";
const NWG_REQUEST_KEYS_SHEET = "Request Keys";

const NWG_PERMISSION_DEFS = [
  { key: "members", label: "Members", description: "Create, edit and view member records" },
  { key: "memberships", label: "Memberships", description: "Create, renew, extend and cancel memberships" },
  { key: "invoices", label: "Invoices", description: "Create invoices and view billing" },
  { key: "payments", label: "Payments", description: "Record and view payments" },
  { key: "expenses", label: "Expenses", description: "Create and manage gym expenses" },
  { key: "reminders", label: "WhatsApp reminders", description: "Send manual reminders and view reminder logs" },
  { key: "reports", label: "Reports", description: "View and export financial and membership reports" },
];

const NWG_DEFAULT_ADMIN_PERMISSIONS = ["members", "memberships", "invoices", "payments", "expenses", "reminders"];

/** Actions that require an authenticated admin and the listed permission. */
const NWG_ACTION_PERMISSIONS = {
  me: "dashboard",
  logout: "dashboard",
  getDashboard: "dashboard",
  getMembers: "members",
  getMemberById: "members",
  createMember: "members",
  updateMember: "members",
  deleteMember: "members",
  restoreMember: "members",
  getPlans: "memberships",
  createPlan: "__super__",
  updatePlan: "__super__",
  getMemberships: "memberships",
  getMembershipById: "memberships",
  createMembership: "memberships",
  renewMembership: "memberships",
  extendMembership: "memberships",
  cancelMembership: "memberships",
  getInvoices: "invoices",
  getInvoiceById: "invoices",
  createInvoice: "invoices",
  getPayments: "payments",
  getPaymentById: "payments",
  createPayment: "payments",
  getExpenses: "expenses",
  createExpense: "expenses",
  updateExpense: "expenses",
  deleteExpense: "expenses",
  getReports: "reports",
  getSettings: "dashboard",
  updateSettings: "__super__",
  getAdmins: "__super__",
  createAdmin: "__super__",
  updateAdmin: "__super__",
  changePassword: "dashboard",
  getAuditLogs: "__super__",
  getReminderCandidates: "reminders",
  sendManualWhatsAppLink: "reminders",
  confirmManualReminder: "reminders",
  getReminderLogs: "reminders",
  getWhatsAppStatus: "reminders",
  updateWhatsAppConfig: "__super__",
  sendTestWhatsApp: "__super__",
  processScheduledReminders: "__super__",
  runBackup: "__super__",
  getBackupStatus: "dashboard",
  initializeDatabase: "__super__",
};


// ============================================================
// File: Utils.gs
// ============================================================

/**
 * Shared utilities: API envelopes, validation, dates, money, IDs, hashing.
 */

function nwgError_(code, message, details) {
  var err = new Error(message);
  err.name = "NWGError";
  err.code = code || "INTERNAL_ERROR";
  err.details = details || null;
  return err;
}

function isNwgError_(err) {
  return !!(err && err.name === "NWGError");
}

function apiMeta_(requestId) {
  return {
    requestId: requestId || "",
    timestamp: new Date().toISOString(),
    version: NWG_APP_VERSION,
    schemaVersion: NWG_SCHEMA_VERSION,
  };
}

function apiSuccess_(data, requestId) {
  return { success: true, data: data === undefined ? null : data, meta: apiMeta_(requestId) };
}

function apiFailure_(err, requestId) {
  var code = isNwgError_(err) ? err.code : "INTERNAL_ERROR";
  var message = isNwgError_(err)
    ? err.message
    : "Something went wrong. Please try again or contact the administrator.";
  var details = isNwgError_(err) ? err.details : null;
  return {
    success: false,
    error: { code: code, message: message, details: details },
    meta: apiMeta_(requestId),
  };
}

function jsonOutput_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function parseRequest_(e) {
  if (!e || !e.postData || !e.postData.contents) {
    throw nwgError_("VALIDATION_ERROR", "Request body is required.");
  }
  var raw = e.postData.contents;
  if (raw.length > 9 * 1024 * 1024) {
    throw nwgError_("VALIDATION_ERROR", "Request is too large.");
  }
  var body;
  try {
    body = JSON.parse(raw);
  } catch (err) {
    throw nwgError_("VALIDATION_ERROR", "Request body must be valid JSON.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw nwgError_("VALIDATION_ERROR", "Request body must be a JSON object.");
  }
  return body;
}

function newRequestId_() {
  return "req_" + Utilities.getUuid().replace(/-/g, "").slice(0, 16);
}

function truncate_(value, max) {
  var s = value === null || value === undefined ? "" : String(value);
  if (s.length <= max) return s;
  return s.slice(0, Math.max(0, max - 1)) + "…";
}

function safeJson_(value, maxLength) {
  try {
    var s = JSON.stringify(value);
    if (s === undefined) s = "null";
    return truncate_(s, maxLength || 4000);
  } catch (err) {
    return "[unserialisable]";
  }
}

function cloneJson_(value) {
  return JSON.parse(JSON.stringify(value));
}

function cleanText_(value, maxLength) {
  if (value === null || value === undefined) return "";
  var s = String(value);
  s = s.replace(/\r\n/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
  s = s.trim();
  if (maxLength && s.length > maxLength) s = s.slice(0, maxLength);
  return s;
}

function requireString_(value, field, options) {
  options = options || {};
  var s = cleanText_(value, options.maxLength || 500);
  if (!s && !options.optional) {
    throw nwgError_("VALIDATION_ERROR", field + " is required.", { field: field });
  }
  if (options.minLength && s.length < options.minLength) {
    throw nwgError_("VALIDATION_ERROR", field + " must be at least " + options.minLength + " characters.", { field: field });
  }
  if (options.pattern && s && !options.pattern.test(s)) {
    throw nwgError_("VALIDATION_ERROR", options.patternMessage || (field + " has an invalid format."), { field: field });
  }
  if (options.optional && !s) return "";
  return s;
}

function optionalString_(value, maxLength) {
  return cleanText_(value, maxLength || 500);
}

function requireEnum_(value, allowed, field) {
  var v = String(value || "").trim();
  var found = null;
  for (var i = 0; i < allowed.length; i++) {
    if (String(allowed[i]).toLowerCase() === v.toLowerCase()) {
      found = allowed[i];
      break;
    }
  }
  if (!found) {
    throw nwgError_("VALIDATION_ERROR", field + " must be one of: " + allowed.join(", ") + ".", { field: field });
  }
  return found;
}

function optionalEnum_(value, allowed, field, fallback) {
  if (value === null || value === undefined || String(value).trim() === "") return fallback || "";
  return requireEnum_(value, allowed, field);
}

function requireBool_(value, field) {
  if (typeof value === "boolean") return value;
  if (value === "true" || value === "TRUE" || value === "Yes" || value === "yes" || value === "1" || value === 1) return true;
  if (value === "false" || value === "FALSE" || value === "No" || value === "no" || value === "0" || value === 0) return false;
  throw nwgError_("VALIDATION_ERROR", field + " must be true or false.", { field: field });
}

function parseBool_(value, fallback) {
  if (typeof value === "boolean") return value;
  if (value === null || value === undefined || value === "") return !!fallback;
  var s = String(value).trim().toLowerCase();
  if (s === "true" || s === "yes" || s === "1") return true;
  if (s === "false" || s === "no" || s === "0") return false;
  return !!fallback;
}

function toNumber_(value, field, options) {
  options = options || {};
  if (value === "" || value === null || value === undefined) {
    if (options.optional) return options.fallback === undefined ? 0 : options.fallback;
    throw nwgError_("VALIDATION_ERROR", field + " is required.", { field: field });
  }
  var n = typeof value === "number" ? value : Number(String(value).replace(/,/g, "").replace(/[₹$\s]/g, ""));
  if (!isFinite(n)) {
    throw nwgError_("VALIDATION_ERROR", field + " must be a number.", { field: field });
  }
  if (options.min !== undefined && n < options.min) {
    throw nwgError_("VALIDATION_ERROR", field + " must be at least " + options.min + ".", { field: field });
  }
  if (options.max !== undefined && n > options.max) {
    throw nwgError_("VALIDATION_ERROR", field + " must be at most " + options.max + ".", { field: field });
  }
  if (options.integer) n = Math.round(n);
  return n;
}

function round2_(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function money_(value, field, options) {
  options = options || {};
  var n = toNumber_(value, field, { min: options.min === undefined ? 0 : options.min, max: options.max, optional: options.optional, fallback: options.fallback });
  return round2_(n);
}

function requireInt_(value, field, options) {
  options = options || {};
  return toNumber_(value, field, {
    min: options.min === undefined ? 0 : options.min,
    max: options.max === undefined ? 100000000 : options.max,
    optional: options.optional,
    fallback: options.fallback,
    integer: true,
  });
}

function parseDateOnly_(value, field) {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return null;
    return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12, 0, 0, 0);
  }
  var s = String(value).trim();
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) {
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
    if (isNaN(d.getTime())) return null;
    if (d.getFullYear() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) return null;
    return d;
  }
  m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(s);
  if (m) {
    var d2 = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12, 0, 0, 0);
    return isNaN(d2.getTime()) ? null : d2;
  }
  var fallback = new Date(s);
  if (isNaN(fallback.getTime())) return null;
  return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate(), 12, 0, 0, 0);
}

function requireDate_(value, field) {
  var d = parseDateOnly_(value, field);
  if (!d) throw nwgError_("VALIDATION_ERROR", field + " must be a valid date.", { field: field });
  return d;
}

function dateOnly_(value) {
  var d = value instanceof Date ? value : parseDateOnly_(value);
  if (!d) return "";
  var y = d.getFullYear();
  var m = d.getMonth() + 1;
  var day = d.getDate();
  return y + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
}

function isoDateTime_(value) {
  if (!value) return "";
  var d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return "";
  return d.toISOString();
}

function todayDate_() {
  var now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
}

function todayIso_() {
  return dateOnly_(todayDate_());
}

function addDays_(date, days) {
  var d = new Date(date.getTime());
  d.setDate(d.getDate() + Number(days || 0));
  return d;
}

function diffDays_(later, earlier) {
  var a = later instanceof Date ? later : parseDateOnly_(later);
  var b = earlier instanceof Date ? earlier : parseDateOnly_(earlier);
  if (!a || !b) return 0;
  var utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  var utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / 86400000);
}

function dateValue_(value) {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  return parseDateOnly_(value);
}

function dateValueIso_(value) {
  var d = dateValue_(value);
  return d ? dateOnly_(d) : "";
}

function compareIsoDates_(a, b) {
  var av = dateValueIso_(a);
  var bv = dateValueIso_(b);
  if (av === bv) return 0;
  if (!av) return -1;
  if (!bv) return 1;
  return av < bv ? -1 : 1;
}

function startOfMonth_(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1, 12, 0, 0, 0);
}

function endOfMonth_(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 12, 0, 0, 0);
}

function monthKey_(value) {
  var d = value instanceof Date ? value : parseDateOnly_(value);
  if (!d) return "";
  var m = d.getMonth() + 1;
  return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m;
}

function monthLabel_(key) {
  var parts = String(key).split("-");
  if (parts.length < 2) return String(key);
  var names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return names[Number(parts[1]) - 1] + " " + parts[0];
}

function startOfWeekMonday_(value) {
  var d = value instanceof Date ? value : parseDateOnly_(value);
  var day = d.getDay();
  var offset = day === 0 ? -6 : 1 - day;
  return addDays_(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0), offset);
}

function isDateInRange_(value, fromIso, toIso) {
  var d = dateValueIso_(value);
  if (!d) return false;
  if (fromIso && d < fromIso) return false;
  if (toIso && d > toIso) return false;
  return true;
}

function normalizeDigits_(value) {
  return String(value === null || value === undefined ? "" : value).replace(/[^\d]/g, "");
}

function normalizePhone_(value, countryCode) {
  var cc = normalizeDigits_(countryCode || "91");
  var digits = normalizeDigits_(value);
  if (!digits) return "";
  if (digits.indexOf("00") === 0) digits = digits.slice(2);
  if (cc && digits.length === 10) return cc + digits;
  if (cc && digits.length === cc.length + 10 && digits.indexOf(cc) === 0) return digits;
  return digits;
}

function normalizeLocalPhone_(value, countryCode) {
  var cc = normalizeDigits_(countryCode || "91");
  var digits = normalizeDigits_(value);
  if (!digits) return "";
  if (cc && digits.length === cc.length + 10 && digits.indexOf(cc) === 0) return digits.slice(cc.length);
  return digits;
}

function validatePhone_(value, countryCode, field) {
  var cc = normalizeDigits_(countryCode || "91");
  var local = normalizeLocalPhone_(value, cc);
  if (cc === "91") {
    if (!/^[6-9]\d{9}$/.test(local)) {
      throw nwgError_("VALIDATION_ERROR", field + " must be a valid 10-digit Indian mobile number.", { field: field });
    }
  } else if (local.length < 7 || local.length > 15) {
    throw nwgError_("VALIDATION_ERROR", field + " must contain 7 to 15 digits.", { field: field });
  }
  return local;
}

function validateWhatsApp_(value, countryCode, field) {
  var full = normalizePhone_(value, countryCode);
  if (!full || full.length < 10 || full.length > 15) {
    throw nwgError_("VALIDATION_ERROR", field + " must be a valid WhatsApp number with country code.", { field: field });
  }
  return full;
}

function formatPhoneDisplay_(value) {
  var d = normalizeDigits_(value);
  if (d.length === 12 && d.indexOf("91") === 0) {
    return "+91 " + d.slice(2, 7) + " " + d.slice(7);
  }
  if (d.length === 10) return d.slice(0, 5) + " " + d.slice(5);
  return (d ? "+" : "") + d;
}

function formulaSafe_(value) {
  if (typeof value !== "string") return value;
  if (/^[=+\-@\t\r]/.test(value)) return "'" + value;
  return value;
}

function safeForSheet_(value) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value;
  if (typeof value === "number" || typeof value === "boolean") return value;
  return formulaSafe_(String(value));
}

function csvEscape_(value) {
  var s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function toHex_(bytes) {
  var out = "";
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    out += (b < 16 ? "0" : "") + b.toString(16);
  }
  return out;
}

function fromHex_(hex) {
  var clean = String(hex || "").replace(/[^0-9a-f]/gi, "");
  var out = [];
  for (var i = 0; i < clean.length; i += 2) {
    out.push(parseInt(clean.slice(i, i + 2), 16));
  }
  return out;
}

function utf8Bytes_(text) {
  var bytes = [];
  for (var i = 0; i < text.length; i++) {
    var code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff) {
      var next = text.charCodeAt(++i);
      var cp = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
      bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return bytes;
}

function sha256Hex_(text) {
  return toHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8));
}

function randomHex_(bytes) {
  var out = "";
  while (out.length < bytes * 2) {
    out += Utilities.getUuid().replace(/-/g, "");
  }
  return out.slice(0, bytes * 2);
}

function generateToken_() {
  return randomHex_(32) + randomHex_(8);
}

function timingSafeEqual_(a, b) {
  a = String(a || "");
  b = String(b || "");
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function generateTechId_(prefix) {
  return prefix + "_" + Utilities.getUuid().replace(/-/g, "").slice(0, 20);
}

function uniqueStrings_(arr) {
  var seen = {};
  var out = [];
  for (var i = 0; i < (arr || []).length; i++) {
    var v = String(arr[i]).trim();
    if (!v || seen[v.toLowerCase()]) continue;
    seen[v.toLowerCase()] = true;
    out.push(v);
  }
  return out;
}

function sortByKey_(items, key, direction) {
  var dir = direction === "desc" ? -1 : 1;
  return items.slice().sort(function (a, b) {
    var av = a[key];
    var bv = b[key];
    if (av instanceof Date) av = av.getTime();
    if (bv instanceof Date) bv = bv.getTime();
    if (typeof av === "string") av = av.toLowerCase();
    if (typeof bv === "string") bv = bv.toLowerCase();
    if (av === bv) return 0;
    if (av === null || av === undefined || av === "") return -1 * dir;
    if (bv === null || bv === undefined || bv === "") return 1 * dir;
    return av < bv ? -1 * dir : 1 * dir;
  });
}

function paginate_(items, page, pageSize) {
  var p = Math.max(1, Number(page || 1));
  var size = Math.min(NWG_MAX_PAGE_SIZE, Math.max(1, Number(pageSize || 20)));
  var total = items.length;
  var totalPages = Math.max(1, Math.ceil(total / size));
  if (p > totalPages) p = totalPages;
  var start = (p - 1) * size;
  return {
    items: items.slice(start, start + size),
    page: p,
    pageSize: size,
    total: total,
    totalPages: totalPages,
  };
}

function parseDayList_(value) {
  if (Array.isArray(value)) value = value.join(",");
  var parts = String(value === null || value === undefined ? "" : value)
    .split(/[,\s;]+/)
    .filter(function (s) { return s !== ""; });
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var n = Number(parts[i]);
    if (!isFinite(n) || n < 0 || n > 365 || Math.floor(n) !== n) {
      throw nwgError_("VALIDATION_ERROR", "Day values must be whole numbers between 0 and 365.", { field: "reminder_days" });
    }
    if (out.indexOf(n) === -1) out.push(n);
  }
  out.sort(function (a, b) { return a - b; });
  return out;
}

function joinDayList_(arr) {
  return parseDayList_(arr).join(",");
}

function safeNumber_(value) {
  var n = Number(value);
  return isFinite(n) ? n : 0;
}

function sum_(arr, fn) {
  var total = 0;
  for (var i = 0; i < arr.length; i++) total += Number(fn ? fn(arr[i], i) : arr[i]) || 0;
  return total;
}

function countBy_(arr, fn) {
  var out = {};
  for (var i = 0; i < arr.length; i++) {
    var key = fn(arr[i], i);
    if (key === null || key === undefined || key === "") continue;
    out[key] = (out[key] || 0) + 1;
  }
  return out;
}

function groupSum_(arr, keyFn, valueFn) {
  var out = {};
  for (var i = 0; i < arr.length; i++) {
    var key = keyFn(arr[i], i);
    if (key === null || key === undefined || key === "") continue;
    out[key] = (out[key] || 0) + (Number(valueFn(arr[i], i)) || 0);
  }
  return out;
}

function getScriptProp_(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

function setScriptProp_(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, value === null || value === undefined ? "" : String(value));
}

function deleteScriptProp_(key) {
  PropertiesService.getScriptProperties().deleteProperty(key);
}

function getEffectiveTimezone_(settings) {
  var tz = settings && settings.timezone ? settings.timezone : "Asia/Kolkata";
  try {
    Utilities.formatDate(new Date(), tz, "yyyy");
    return tz;
  } catch (err) {
    return "Asia/Kolkata";
  }
}

function formatInTimezone_(date, tz, format) {
  if (!date) return "";
  var d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return "";
  return Utilities.formatDate(d, getEffectiveTimezone_({ timezone: tz }), format || "dd MMM yyyy");
}

function isPlainObject_(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date);
}


// ============================================================
// File: Database.gs
// ============================================================

/**
 * Database layer: spreadsheet access, canonical sheets, table IO, settings,
 * ID generation, dashboard generation and scheduled triggers.
 */

function getDb_() {
  var spreadsheetId = getScriptProp_("SPREADSHEET_ID");
  var ss = null;
  if (spreadsheetId) {
    try {
      ss = SpreadsheetApp.openById(spreadsheetId);
    } catch (err) {
      throw nwgError_(
        "CONFIG_ERROR",
        "Could not open the configured spreadsheet. Check the SPREADSHEET_ID script property and sharing permissions."
      );
    }
  } else {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }
  if (!ss) {
    throw nwgError_(
      "CONFIG_ERROR",
      "No spreadsheet is connected. Bind this script to the gym spreadsheet or set the SPREADSHEET_ID script property."
    );
  }
  return ss;
}

function getSheet_(name) {
  var sheet = getDb_().getSheetByName(name);
  if (!sheet) throw nwgError_("CONFIG_ERROR", 'The database sheet "' + name + '" is missing. Run database initialization.');
  return sheet;
}

function sheetExists_(name) {
  try {
    return !!getDb_().getSheetByName(name);
  } catch (err) {
    return false;
  }
}

function ensureSheetExists_(name) {
  var ss = getDb_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function normalizeHeader_(value) {
  return String(value === null || value === undefined ? "" : value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function isBlankValue_(value) {
  return value === null || value === undefined || String(value).trim() === "";
}

function sheetHeaderMap_(sheet) {
  var lastCol = Math.max(1, sheet.getLastColumn());
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var map = {};
  for (var i = 0; i < headers.length; i++) {
    var h = String(headers[i] === null || headers[i] === undefined ? "" : headers[i]).trim();
    if (!h) continue;
    var key = normalizeHeader_(h);
    if (!map[key]) map[key] = { index: i, header: h };
  }
  return { headers: headers.map(function (h) { return String(h === null || h === undefined ? "" : h).trim(); }), map: map };
}

function columnIndex_(sheet, header) {
  var info = sheetHeaderMap_(sheet);
  var hit = info.map[normalizeHeader_(header)];
  return hit ? hit.index : -1;
}

function columnLetter_(index) {
  var n = index + 1;
  var letters = "";
  while (n > 0) {
    var rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function columnLetterFor_(headers, header) {
  for (var i = 0; i < headers.length; i++) {
    if (normalizeHeader_(headers[i]) === normalizeHeader_(header)) return columnLetter_(i);
  }
  return null;
}

/**
 * Reads an entire table into objects. Header row is always row 1 after
 * normalisation. Row numbers are exposed as non-enumerable `__row`.
 */
function readTable_(name) {
  var sheet = getSheet_(name);
  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(1, sheet.getLastColumn());
  var headerInfo = sheetHeaderMap_(sheet);
  var headers = headerInfo.headers;
  var objects = [];
  if (lastRow < 2) {
    return { sheet: sheet, headers: headers, objects: objects, lastRow: lastRow };
  }
  var values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  for (var r = 0; r < values.length; r++) {
    var row = values[r];
    var any = false;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var h = headers[c];
      if (!h) continue;
      var val = row[c];
      if (!isBlankValue_(val)) any = true;
      obj[h] = val;
    }
    if (!any) continue;
    Object.defineProperty(obj, "__row", { value: r + 2, enumerable: false, writable: true, configurable: true });
    objects.push(obj);
  }
  return { sheet: sheet, headers: headers, objects: objects, lastRow: lastRow };
}

function writeRowValues_(sheet, rowNumber, headers, object, extraHeaders) {
  var allHeaders = headers.concat(extraHeaders || []);
  var values = [];
  for (var i = 0; i < allHeaders.length; i++) {
    if (!allHeaders[i]) {
      values.push("");
      continue;
    }
    values.push(safeForSheet_(object[allHeaders[i]]));
  }
  sheet.getRange(rowNumber, 1, 1, Math.max(1, allHeaders.length)).setValues([values]);
}

function appendObject_(name, object) {
  var sheet = getSheet_(name);
  var info = sheetHeaderMap_(sheet);
  var values = [];
  for (var i = 0; i < info.headers.length; i++) {
    if (!info.headers[i]) {
      values.push("");
      continue;
    }
    values.push(safeForSheet_(object[info.headers[i]]));
  }
  sheet.appendRow(values);
  return sheet.getLastRow();
}

function updateObject_(_name, object) {
  var sheet = getSheet_(_name);
  var rowNumber = object.__row;
  if (!rowNumber) throw nwgError_("INTERNAL_ERROR", "Cannot update a record without a row number.");
  var info = sheetHeaderMap_(sheet);
  var values = [];
  for (var i = 0; i < info.headers.length; i++) {
    if (!info.headers[i]) {
      values.push("");
      continue;
    }
    values.push(safeForSheet_(object[info.headers[i]]));
  }
  sheet.getRange(rowNumber, 1, 1, Math.max(1, info.headers.length)).setValues([values]);
  return rowNumber;
}

function findObjectBy_(table, header, value) {
  var wanted = String(value).toLowerCase();
  for (var i = 0; i < table.objects.length; i++) {
    if (String(table.objects[i][header] === null || table.objects[i][header] === undefined ? "" : table.objects[i][header]).toLowerCase() === wanted) {
      return table.objects[i];
    }
  }
  return null;
}

function findObjectsBy_(table, header, value) {
  var wanted = String(value).toLowerCase();
  var out = [];
  for (var i = 0; i < table.objects.length; i++) {
    if (String(table.objects[i][header] === null || table.objects[i][header] === undefined ? "" : table.objects[i][header]).toLowerCase() === wanted) {
      out.push(table.objects[i]);
    }
  }
  return out;
}

function getHeaderColumnIndex_(headers, header) {
  for (var i = 0; i < headers.length; i++) {
    if (normalizeHeader_(headers[i]) === normalizeHeader_(header)) return i;
  }
  return -1;
}

/** Generates the next business ID, scanning only the relevant column. */
function nextBusinessId_(sheetName, header, prefix, width) {
  var sheet = getSheet_(sheetName);
  var info = sheetHeaderMap_(sheet);
  var hit = info.map[normalizeHeader_(header)];
  var max = 0;
  if (hit && sheet.getLastRow() > 1) {
    var values = sheet.getRange(2, hit.index + 1, sheet.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < values.length; i++) {
      var s = String(values[i][0] === null || values[i][0] === undefined ? "" : values[i][0]);
      var m = s.match(/(\d+)\s*$/);
      if (m) {
        var n = Number(m[1]);
        if (isFinite(n) && n > max) max = n;
      }
    }
  }
  var next = max + 1;
  var padded = String(next);
  while (padded.length < (width || 4)) padded = "0" + padded;
  return String(prefix).replace(/-+$/, "") + "-" + padded;
}

function generateInvoiceNumber_(settings, invoiceDate) {
  var year = (invoiceDate instanceof Date ? invoiceDate : parseDateOnly_(invoiceDate) || todayDate_()).getFullYear();
  var prefix = (settings.invoice_prefix || "INV").replace(/[^A-Za-z0-9_-]/g, "");
  return nextBusinessId_("Invoices", "Invoice Number", prefix + "-" + year, 4);
}

function generateMemberId_(settings) {
  return nextBusinessId_("Members", "Member ID", (settings.member_id_prefix || "NWG").replace(/[^A-Za-z0-9_-]/g, ""), 4);
}

function generateMembershipId_() {
  return nextBusinessId_("Memberships", "Membership ID", "MS", 4);
}

function generatePaymentId_() {
  return nextBusinessId_("Payments", "Payment ID", "PAY", 4);
}

function generateExpenseId_() {
  return nextBusinessId_("Expenses", "Expense ID", "EXP", 4);
}

function generateAdminId_() {
  return nextBusinessId_("Admins", "Admin ID", "ADM", 4);
}

function settingValue_(settings, key, fallback) {
  if (!settings) return fallback;
  if (Object.prototype.hasOwnProperty.call(settings, key) && settings[key] !== "" && settings[key] !== null && settings[key] !== undefined) {
    return settings[key];
  }
  for (var i = 0; i < NWG_SETTING_DEFS.length; i++) {
    if (NWG_SETTING_DEFS[i].key === key) return NWG_SETTING_DEFS[i].value;
  }
  return fallback;
}

function settingBool_(settings, key, fallback) {
  return parseBool_(settingValue_(settings, key, fallback ? "true" : "false"), fallback);
}

function settingInt_(settings, key, fallback) {
  var n = Number(settingValue_(settings, key, fallback));
  return isFinite(n) ? n : fallback;
}

function settingNumber_(settings, key, fallback) {
  var n = Number(settingValue_(settings, key, fallback));
  return isFinite(n) ? n : fallback;
}

function readSettings_() {
  var table = readTable_("Settings");
  var out = {};
  var labels = {};
  for (var i = 0; i < table.objects.length; i++) {
    var row = table.objects[i];
    var key = String(row.Key === null || row.Key === undefined ? "" : row.Key).trim();
    if (!key) continue;
    out[key] = row.Value === null || row.Value === undefined ? "" : String(row.Value);
    labels[key] = row.Label || "";
  }
  for (var d = 0; d < NWG_SETTING_DEFS.length; d++) {
    var def = NWG_SETTING_DEFS[d];
    if (!Object.prototype.hasOwnProperty.call(out, def.key)) out[def.key] = String(def.value);
  }
  return { values: out, labels: labels, table: table };
}

function seedDefaultSettings_() {
  var table = readTable_("Settings");
  var existing = {};
  for (var i = 0; i < table.objects.length; i++) {
    existing[String(table.objects[i].Key || "").trim()] = true;
  }
  var now = new Date();
  for (var d = 0; d < NWG_SETTING_DEFS.length; d++) {
    var def = NWG_SETTING_DEFS[d];
    if (existing[def.key]) continue;
    appendObject_("Settings", {
      Key: def.key,
      Value: String(def.value),
      Label: def.label,
      Description: def.description || "",
      "Updated At": now,
      "Updated By": "system",
    });
  }
}

function updateSettingValue_(key, value, adminName) {
  var table = readTable_("Settings");
  var row = findObjectBy_(table, "Key", key);
  var def = null;
  for (var i = 0; i < NWG_SETTING_DEFS.length; i++) {
    if (NWG_SETTING_DEFS[i].key === key) { def = NWG_SETTING_DEFS[i]; break; }
  }
  if (!row) {
    appendObject_("Settings", {
      Key: key,
      Value: String(value === null || value === undefined ? "" : value),
      Label: def ? def.label : key,
      Description: def ? (def.description || "") : "",
      "Updated At": new Date(),
      "Updated By": adminName || "system",
    });
    return;
  }
  row.Value = String(value === null || value === undefined ? "" : value);
  row.Label = row.Label || (def ? def.label : key);
  row["Updated At"] = new Date();
  row["Updated By"] = adminName || "system";
  updateObject_("Settings", row);
}

function getMetaValue_(key, fallback) {
  try {
    var table = readTable_(NWG_META_SHEET);
    var row = findObjectBy_(table, "Key", key);
    return row ? row.Value : fallback;
  } catch (err) {
    return fallback;
  }
}

function setMetaValue_(key, value) {
  try {
    var table = readTable_(NWG_META_SHEET);
    var row = findObjectBy_(table, "Key", key);
    if (row) {
      row.Value = String(value);
      updateObject_(NWG_META_SHEET, row);
    } else {
      appendObject_(NWG_META_SHEET, { Key: key, Value: String(value) });
    }
  } catch (err) {
    // Meta data must never break a business operation.
  }
}

function recordMigrationIssue_(sheetName, rowNumber, reason, rawData) {
  try {
    var sheet = ensureSheetExists_("_Migration Issues");
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, NWG_SCHEMAS["_Migration Issues"].length).setValues([NWG_SCHEMAS["_Migration Issues"]]);
    }
    appendObject_("_Migration Issues", {
      Sheet: sheetName,
      Row: rowNumber || "",
      Reason: reason,
      "Raw Data": safeJson_(rawData, 4000),
    });
  } catch (err) {
    // Best-effort only.
  }
}

function isDatabaseInitialized_() {
  try {
    var ss = getDb_();
    var required = ["Members", "Plans", "Memberships", "Invoices", "Payments", "Expenses", "Settings", "Admins"];
    for (var i = 0; i < required.length; i++) {
      if (!ss.getSheetByName(required[i])) return false;
    }
    return true;
  } catch (err) {
    return false;
  }
}

function countAdmins_() {
  try {
    return readTable_("Admins").objects.length;
  } catch (err) {
    return 0;
  }
}

function ensureDatabaseReady_() {
  if (!isDatabaseInitialized_()) {
    throw nwgError_(
      "CONFIG_ERROR",
      "The gym database is not initialized yet. Complete first-time setup or run initializeDatabase from the Apps Script editor."
    );
  }
}

function initializeDatabaseInternal_(options) {
  options = options || {};
  var ss = getDb_();
  var warnings = [];
  var created = [];
  var migrated = [];
  var now = new Date();
  var hadMigration = false;

  // Determine whether any existing sheet needs structural migration before
  // mutating anything. A full Drive backup is attempted first.
  var schemaNames = Object.keys(NWG_SCHEMAS);
  for (var i = 0; i < schemaNames.length; i++) {
    var n = schemaNames[i];
    if (n === "Dashboard" || n === "Guide" || n === "_Migration Issues" || n === "_Meta") continue;
    var existing = ss.getSheetByName(n);
    if (existing) {
      var state = inspectSheetState_(n, existing);
      if (state.needsMigration) { hadMigration = true; break; }
    }
  }
  var backup = null;
  if (hadMigration) {
    try {
      backup = createBackupCopy_("pre-migration");
    } catch (err) {
      warnings.push("Pre-migration backup could not be created: " + err.message + ". Data is still preserved by the migration routine.");
    }
  }

  // Core sheets, in an order that supports cross-sheet reconciliation.
  var ordered = ["Settings", "Members", "Plans", "Payments", "Memberships", "Invoices", "Expenses", "Reminder Log"];
  for (var o = 0; o < ordered.length; o++) {
    var result = ensureCanonicalSheet_(ordered[o], { preserve: true });
    if (result.created) created.push(ordered[o]);
    if (result.migrated) migrated.push(ordered[o]);
    if (result.warning) warnings.push(result.warning);
  }

  // Supporting sheets.
  var supporting = ["Admins", "Sessions", "Audit Log", "Request Keys", "_Meta", "_Migration Issues"];
  for (var s = 0; s < supporting.length; s++) {
    var support = ensureCanonicalSheet_(supporting[s], { preserve: true });
    if (support.created) created.push(supporting[s]);
    if (support.migrated) migrated.push(supporting[s]);
  }

  seedDefaultSettings_();
  seedDefaultPlans_();

  // Derive/repair calculated values after migration and seeding.
  var reconcile = reconcileDatabase_();

  // Dashboard and human-facing guide.
  ensureDashboardSheet_();
  ensureGuideSheet_();

  setMetaValue_("schema_version", NWG_SCHEMA_VERSION);
  setMetaValue_("last_initialized_at", now.toISOString());
  setMetaValue_("app_version", NWG_APP_VERSION);

  var triggerResult = ensureAppTriggers_();
  if (triggerResult.warning) warnings.push(triggerResult.warning);

  return {
    initialized: true,
    spreadsheetName: ss.getName(),
    spreadsheetId: ss.getId(),
    sheetsCreated: created,
    sheetsMigrated: migrated,
    warnings: warnings,
    backup: backup,
    reconcile: reconcile,
    triggers: triggerResult,
    adminCount: countAdmins_(),
    needsBootstrap: countAdmins_() === 0,
    timestamp: now.toISOString(),
  };
}

function seedDefaultPlans_() {
  var table = readTable_("Plans");
  var existing = {};
  for (var i = 0; i < table.objects.length; i++) {
    var name = String(table.objects[i]["Plan Name"] || "").trim().toLowerCase();
    if (name) existing[name] = true;
  }
  var now = new Date();
  for (var p = 0; p < NWG_DEFAULT_PLANS.length; p++) {
    var plan = NWG_DEFAULT_PLANS[p];
    if (existing[plan.name.toLowerCase()]) continue;
    appendObject_("Plans", {
      ID: generateTechId_("plan"),
      "Plan Name": plan.name,
      "Duration (Days)": plan.days,
      Price: plan.price,
      Active: "Yes",
      Description: plan.description,
      "Created At": now,
      "Updated At": now,
    });
  }
}

function ensureAppTriggers_() {
  var warnings = [];
  var created = [];
  try {
    var existing = ScriptApp.getProjectTriggers();
    var handlers = {};
    for (var i = 0; i < existing.length; i++) handlers[existing[i].getHandlerFunction()] = true;

    if (!handlers.processScheduledReminders) {
      ScriptApp.newTrigger("processScheduledReminders").timeBased().everyHours(1).create();
      created.push("processScheduledReminders (hourly)");
    }
    if (!handlers.runDailyMaintenance) {
      ScriptApp.newTrigger("runDailyMaintenance").timeBased().atHour(2).everyDays(1).create();
      created.push("runDailyMaintenance (daily 02:00)");
    }
  } catch (err) {
    warnings.push(
      "Scheduled triggers could not be created automatically (" +
        err.message +
        "). Create them manually in the Apps Script Triggers panel: processScheduledReminders hourly and runDailyMaintenance daily."
    );
  }
  return { created: created, warning: warnings.length ? warnings.join(" ") : "" };
}

function reconcileDatabase_() {
  var changed = { invoices: 0, payments: 0, memberships: 0, members: 0 };
  var now = new Date();
  var settingsBundle = readSettings_();
  var settings = settingsBundle.values;
  var countryCode = settings.whatsapp_country_code || "91";

  // Payments -> ensure member ID from invoice.
  var paymentsTable = readTable_("Payments");
  var invoicesTable = readTable_("Invoices");
  var invoiceByNumber = {};
  for (var i = 0; i < invoicesTable.objects.length; i++) {
    var inv = invoicesTable.objects[i];
    var invNo = String(inv["Invoice Number"] || "").trim();
    if (invNo) invoiceByNumber[invNo.toLowerCase()] = inv;
  }

  for (var p = 0; p < paymentsTable.objects.length; p++) {
    var pay = paymentsTable.objects[p];
    var changedPay = false;
    var invoiceNumber = String(pay["Invoice Number"] || "").trim();
    var linkedInvoice = invoiceNumber ? invoiceByNumber[invoiceNumber.toLowerCase()] : null;
    if (!pay["Member ID"] && linkedInvoice && linkedInvoice["Member ID"]) {
      pay["Member ID"] = linkedInvoice["Member ID"];
      changedPay = true;
    }
    if (!pay.Amount && pay.Amount !== 0) {
      pay.Amount = 0;
      changedPay = true;
    }
    if (!pay["Created At"]) {
      pay["Created At"] = now;
      changedPay = true;
    }
    if (!pay.ID) {
      pay.ID = generateTechId_("pay");
      changedPay = true;
    }
    if (changedPay) {
      updateObject_("Payments", pay);
      changed.payments++;
    }
  }

  // Recompute invoices from payments.
  var paymentsTable2 = readTable_("Payments");
  var paidByInvoice = {};
  for (var p2 = 0; p2 < paymentsTable2.objects.length; p2++) {
    var key = String(paymentsTable2.objects[p2]["Invoice Number"] || "").trim().toLowerCase();
    if (!key) continue;
    paidByInvoice[key] = (paidByInvoice[key] || 0) + safeNumber_(paymentsTable2.objects[p2].Amount);
  }
  var invoicesTable2 = readTable_("Invoices");
  for (var invI = 0; invI < invoicesTable2.objects.length; invI++) {
    var invoice = invoicesTable2.objects[invI];
    var invKey = String(invoice["Invoice Number"] || "").trim().toLowerCase();
    var subtotal = round2_(safeNumber_(invoice.Subtotal));
    var discount = round2_(safeNumber_(invoice.Discount));
    var tax = round2_(safeNumber_(invoice.Tax));
    var total = round2_(subtotal - discount + tax);
    var paid = round2_(paidByInvoice[invKey] || 0);
    var balance = round2_(Math.max(0, total - paid));
    var status = balance <= 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";
    var changedInv = false;
    if (round2_(safeNumber_(invoice.Total)) !== total) { invoice.Total = total; changedInv = true; }
    if (round2_(safeNumber_(invoice["Paid Amount"])) !== paid) { invoice["Paid Amount"] = paid; changedInv = true; }
    if (round2_(safeNumber_(invoice.Balance)) !== balance) { invoice.Balance = balance; changedInv = true; }
    if (String(invoice["Payment Status"] || "") !== status) { invoice["Payment Status"] = status; changedInv = true; }
    if (!invoice["Created At"]) { invoice["Created At"] = now; changedInv = true; }
    if (!invoice.ID) { invoice.ID = generateTechId_("inv"); changedInv = true; }
    if (changedInv) {
      updateObject_("Invoices", invoice);
      changed.invoices++;
    }
  }

  // Membership derived fields and member summary.
  var membershipsTable = readTable_("Memberships");
  var membershipsByMember = {};
  for (var mI = 0; mI < membershipsTable.objects.length; mI++) {
    var ms = membershipsTable.objects[mI];
    var changedMs = false;
    var start = dateValue_(ms["Start Date"]);
    var end = dateValue_(ms["End Date"]);
    if (start && end && !Number(ms["Duration (Days)"])) {
      ms["Duration (Days)"] = diffDays_(end, start) + 1;
      changedMs = true;
    }
    if (!Number(ms["Duration (Days)"])) {
      ms["Duration (Days)"] = 1;
      changedMs = true;
    }
    var net = round2_(safeNumber_(ms["Plan Price"]) - safeNumber_(ms.Discount));
    if (round2_(safeNumber_(ms["Net Amount"])) !== net) {
      ms["Net Amount"] = net;
      changedMs = true;
    }
    if (!ms.Type) {
      ms.Type = ms["Previous Membership ID"] ? "Renewal" : "New";
      changedMs = true;
    }
    if (!ms.ID) {
      ms.ID = generateTechId_("ms");
      changedMs = true;
    }
    if (!ms["Created At"]) {
      ms["Created At"] = now;
      changedMs = true;
    }
    var derivedMsStatus = deriveMembershipStatus_(ms);
    if (String(ms.Status || "") !== derivedMsStatus) {
      ms.Status = derivedMsStatus;
      changedMs = true;
    }
    if (changedMs) {
      updateObject_("Memberships", ms);
      changed.memberships++;
    }
    var memberId = String(ms["Member ID"] || "").trim();
    if (memberId) {
      if (!membershipsByMember[memberId]) membershipsByMember[memberId] = [];
      membershipsByMember[memberId].push(ms);
    }
  }

  // Member summary fields + status. Legacy members without membership records
  // retain their imported plan/expiry as a fallback.
  var membersTable = readTable_("Members");
  for (var memI = 0; memI < membersTable.objects.length; memI++) {
    var member = membersTable.objects[memI];
    var changedMem = false;
    if (!member.ID) { member.ID = generateTechId_("mem"); changedMem = true; }
    if (!member["Created At"]) { member["Created At"] = now; changedMem = true; }
    if (!member["Updated At"]) { member["Updated At"] = now; changedMem = true; }
    if (!member["Joining Date"]) { member["Joining Date"] = now; changedMem = true; }
    if (!member.Phone && member["WhatsApp Number"]) {
      member.Phone = normalizeLocalPhone_(member["WhatsApp Number"], countryCode);
      changedMem = true;
    }
    if (member.Phone) {
      var local = normalizeLocalPhone_(member.Phone, countryCode);
      if (String(member.Phone) !== local) { member.Phone = local; changedMem = true; }
    }
    if (!member["WhatsApp Number"] && member.Phone) {
      member["WhatsApp Number"] = normalizePhone_(member.Phone, countryCode);
      changedMem = true;
    }
    if (!member["WhatsApp Consent"]) { member["WhatsApp Consent"] = "No"; changedMem = true; }
    var list = membershipsByMember[String(member["Member ID"] || "").trim()] || [];
    if (list.length) {
      var summary = summarizeMemberMemberships_(list);
      if (member["Current Plan"] !== summary.currentPlan) { member["Current Plan"] = summary.currentPlan; changedMem = true; }
      if (dateValueIso_(member["Membership Start"]) !== summary.startIso) { member["Membership Start"] = summary.startDate; changedMem = true; }
      if (dateValueIso_(member["Expiry Date"]) !== summary.expiryIso) { member["Expiry Date"] = summary.expiryDate; changedMem = true; }
      if (String(member.Status || "") !== summary.status) { member.Status = summary.status; changedMem = true; }
    } else if (!member.Status) {
      member.Status = member["Expiry Date"] ? (compareIsoDates_(member["Expiry Date"], todayIso_()) < 0 ? "Expired" : "Active") : "Inactive";
      changedMem = true;
    }
    if (member["Deleted At"] && String(member.Status) !== "Deleted") {
      member.Status = "Deleted";
      changedMem = true;
    }
    if (changedMem) {
      updateObject_("Members", member);
      changed.members++;
    }
  }

  return changed;
}

function summarizeMemberMemberships_(memberships) {
  var live = [];
  for (var i = 0; i < memberships.length; i++) {
    if (String(memberships[i].Status || "").toLowerCase() !== "cancelled") live.push(memberships[i]);
  }
  if (!live.length) {
    return { currentPlan: "", startDate: null, startIso: "", expiryDate: null, expiryIso: "", status: "Cancelled" };
  }
  live.sort(function (a, b) {
    return compareIsoDates_(b["End Date"], a["End Date"]);
  });
  var latest = live[0];
  var today = todayIso_();
  var active = null;
  for (var j = 0; j < live.length; j++) {
    var s = dateValueIso_(live[j]["Start Date"]);
    var e = dateValueIso_(live[j]["End Date"]);
    if (s && e && s <= today && e >= today) {
      if (!active || e > dateValueIso_(active["End Date"])) active = live[j];
    }
  }
  var expiry = latest["End Date"];
  var status;
  if (active) status = "Active";
  else if (compareIsoDates_(expiry, today) < 0) status = "Expired";
  else if (compareIsoDates_(latest["Start Date"], today) > 0) status = "Inactive";
  else status = "Active";
  return {
    currentPlan: latest.Plan || "",
    startDate: dateValue_(latest["Start Date"]),
    startIso: dateValueIso_(latest["Start Date"]),
    expiryDate: dateValue_(expiry),
    expiryIso: dateValueIso_(expiry),
    status: status,
  };
}

function deriveMembershipStatus_(membership) {
  if (String(membership.Status || "").toLowerCase() === "cancelled" || membership["Cancelled At"]) return "Cancelled";
  var end = dateValueIso_(membership["End Date"]);
  if (!end) return "Inactive";
  return end < todayIso_() ? "Expired" : "Active";
}

function refreshMemberStatusesInternal_() {
  var members = readTable_("Members");
  var memberships = readTable_("Memberships");
  var byMember = {};
  for (var i = 0; i < memberships.objects.length; i++) {
    var mid = String(memberships.objects[i]["Member ID"] || "").trim();
    if (!mid) continue;
    if (!byMember[mid]) byMember[mid] = [];
    byMember[mid].push(memberships.objects[i]);
  }
  var updated = 0;
  for (var m = 0; m < members.objects.length; m++) {
    var member = members.objects[m];
    if (member["Deleted At"]) continue;
    var list = byMember[String(member["Member ID"] || "").trim()] || [];
    var summary = summarizeMemberMemberships_(list);
    var nextStatus = list.length
      ? summary.status
      : member["Expiry Date"]
        ? (compareIsoDates_(member["Expiry Date"], todayIso_()) < 0 ? "Expired" : "Active")
        : "Inactive";
    var changes = [];
    if (String(member.Status || "") !== nextStatus) {
      member.Status = nextStatus;
      changes.push("status");
    }
    if (list.length) {
      if (member["Current Plan"] !== summary.currentPlan) { member["Current Plan"] = summary.currentPlan; changes.push("plan"); }
      if (dateValueIso_(member["Expiry Date"]) !== summary.expiryIso) { member["Expiry Date"] = summary.expiryDate; changes.push("expiry"); }
      if (dateValueIso_(member["Membership Start"]) !== summary.startIso) { member["Membership Start"] = summary.startDate; changes.push("start"); }
    }
    if (changes.length) {
      member["Updated At"] = new Date();
      updateObject_("Members", member);
      updated++;
    }
  }
  return { updated: updated };
}

function ensureDashboardSheet_() {
  var ss = getDb_();
  var sheet = ss.getSheetByName("Dashboard");
  if (!sheet) sheet = ss.insertSheet("Dashboard");
  // Preserve legacy instructions from the original Excel dashboard.
  try {
    if (sheet.getLastRow() > 0) {
      var existing = sheet.getRange(1, 1, Math.min(sheet.getLastRow(), 30), Math.max(1, sheet.getLastColumn())).getValues();
      if (String(existing[0] && existing[0][0] || "").trim() !== "Metric") {
        var legacyLines = [];
        for (var li = 0; li < existing.length; li++) {
          var parts = [];
          for (var lc = 0; lc < existing[li].length; lc++) {
            if (!isBlankValue_(existing[li][lc])) parts.push(String(existing[li][lc]).trim());
          }
          if (parts.length) legacyLines.push(parts.join(" | "));
        }
        if (legacyLines.length) appendLegacyGuidance_("Dashboard", legacyLines);
      }
    }
  } catch (err) { /* best effort */ }
  sheet.clearContents();
  try { sheet.clearFormats(); } catch (err) { /* ignore */ }

  var memberHeaders = sheetExists_("Members") ? sheetHeaderMap_(getSheet_("Members")).headers : NWG_SCHEMAS.Members;
  var paymentHeaders = sheetExists_("Payments") ? sheetHeaderMap_(getSheet_("Payments")).headers : NWG_SCHEMAS.Payments;
  var invoiceHeaders = sheetExists_("Invoices") ? sheetHeaderMap_(getSheet_("Invoices")).headers : NWG_SCHEMAS.Invoices;
  var expenseHeaders = sheetExists_("Expenses") ? sheetHeaderMap_(getSheet_("Expenses")).headers : NWG_SCHEMAS.Expenses;
  var planHeaders = sheetExists_("Plans") ? sheetHeaderMap_(getSheet_("Plans")).headers : NWG_SCHEMAS.Plans;

  function col(headers, name) { return columnLetterFor_(headers, name) || "A"; }
  var mJoin = col(memberHeaders, "Joining Date");
  var mExpiry = col(memberHeaders, "Expiry Date");
  var mStatus = col(memberHeaders, "Status");
  var mId = col(memberHeaders, "Member ID");
  var mDeleted = col(memberHeaders, "Deleted At");
  var pDate = col(paymentHeaders, "Payment Date");
  var pAmount = col(paymentHeaders, "Amount");
  var iBalance = col(invoiceHeaders, "Balance");
  var eDate = col(expenseHeaders, "Expense Date");
  var eAmount = col(expenseHeaders, "Amount");
  var planPrice = col(planHeaders, "Price");
  var planActive = col(planHeaders, "Active");

  var settings = readSettings_().values;
  var expiringDays = settingInt_(settings, "dashboard_expiring_days", 5);
  var rows = [];
  rows.push([NWG_APP_NAME.toUpperCase(), "", "Live business metrics — calculated from records, never typed in."]);
  rows.push(["Membership, billing and reminder database", "", "Timezone: " + settingValue_(settings, "timezone", "Asia/Kolkata")]);
  rows.push(["", "", ""]);
  rows.push(["Metric", "Value", "Formula source"]);
  rows.push(["Total Members", formulaCell_('=COUNTA(Members!' + mId + '2:' + mId + ')-COUNTIF(Members!' + mDeleted + '2:' + mDeleted + ',"<>")'), "Members"]);
  rows.push(["Active Members", formulaCell_('=COUNTIF(Members!' + mStatus + '2:' + mStatus + ',"Active")'), "Members"]);
  rows.push(["Expired Members", formulaCell_('=COUNTIF(Members!' + mStatus + '2:' + mStatus + ',"Expired")'), "Members"]);
  rows.push(["Expiring Soon", formulaCell_('=COUNTIFS(Members!' + mExpiry + '2:' + mExpiry + ',">="&TODAY(),Members!' + mExpiry + '2:' + mExpiry + ',"<="&TODAY()+' + expiringDays + ',Members!' + mStatus + '2:' + mStatus + ',"Active")'), "Within " + expiringDays + " days"]);
  rows.push(["New This Month", formulaCell_('=COUNTIFS(Members!' + mJoin + '2:' + mJoin + ',">="&EOMONTH(TODAY(),-1)+1,Members!' + mJoin + '2:' + mJoin + ',"<="&EOMONTH(TODAY(),0))'), "Joining date"]);
  rows.push(["Total Collections", formulaCell_('=SUM(Payments!' + pAmount + '2:' + pAmount + ')'), "Cash received (all time)"]);
  rows.push(["Collections This Month", formulaCell_('=SUMIFS(Payments!' + pAmount + '2:' + pAmount + ',Payments!' + pDate + '2:' + pDate + ',">="&EOMONTH(TODAY(),-1)+1,Payments!' + pDate + '2:' + pDate + ',"<="&EOMONTH(TODAY(),0))'), "Cash received this month"]);
  rows.push(["Outstanding Payments", formulaCell_('=SUM(Invoices!' + iBalance + '2:' + iBalance + ')'), "Invoice balances"]);
  rows.push(["Total Expenses", formulaCell_('=SUM(Expenses!' + eAmount + '2:' + eAmount + ')'), "Expenses"]);
  rows.push(["Expenses This Month", formulaCell_('=SUMIFS(Expenses!' + eAmount + '2:' + eAmount + ',Expenses!' + eDate + '2:' + eDate + ',">="&EOMONTH(TODAY(),-1)+1,Expenses!' + eDate + '2:' + eDate + ',"<="&EOMONTH(TODAY(),0))'), "Expenses"]);
  rows.push(["Net Income This Month", formulaCell_('=B11-B14'), "Collections − expenses (cash basis)"]);
  rows.push(["Plans Needing A Price", formulaCell_('=COUNTIFS(Plans!' + planPrice + '2:' + planPrice + ',0,Plans!' + planActive + '2:' + planActive + ',"Yes")'), "Set prices in Plans"]);
  rows.push(["", "", ""]);
  rows.push(["HOW THIS DATABASE WORKS", "", ""]);
  rows.push(["Members", "", "One row per person. Member IDs, statuses, invoice balances and dashboard metrics are maintained by the application and formulas."]);
  rows.push(["Memberships", "", "Every new membership, renewal and extension is a new row. Previous periods are never overwritten."]);
  rows.push(["Invoices & Payments", "", "Invoices show what was billed. Payments show cash actually collected. Balances update when payments are recorded."]);
  rows.push(["WhatsApp", "", "Manual reminders use click-to-chat and are logged as Opened until confirmed. Automatic reminders require Meta Cloud API configuration and customer consent."]);
  rows.push(["Backups", "", "Use Settings → Data & Backup in the app, or create a daily Drive backup trigger."]);

  var maxCols = 3;
  var range = sheet.getRange(1, 1, rows.length, maxCols);
  range.setValues(rows.map(function (r) {
    return r.map(function (v) {
      if (v && typeof v === "object" && v.__formula) return v.__formula;
      return v;
    });
  }));

  try {
    sheet.getRange(1, 1, 1, maxCols).merge();
    sheet.getRange(1, 1).setFontSize(16).setFontWeight("bold").setFontColor("#C8F751");
    sheet.getRange(2, 1, 1, maxCols).merge();
    sheet.getRange(2, 1).setFontColor("#8FA396");
    sheet.getRange(4, 1, 1, 3).setFontWeight("bold").setBackground("#16301F").setFontColor("#E9F5EC");
    sheet.getRange(5, 1, 11, 3).setBorder(true, true, true, true, true, true, "#23342A", SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(5, 1, 11, 2).setFontWeight("bold");
    sheet.getRange(5, 2, 11, 1).setFontColor("#C8F751");
    sheet.getRange(17, 1, 1, 3).setFontWeight("bold").setFontColor("#C8F751");
    sheet.setColumnWidth(1, 230);
    sheet.setColumnWidth(2, 160);
    sheet.setColumnWidth(3, 420);
    sheet.setFrozenRows(4);
  } catch (err) {
    // Formatting is cosmetic; never fail initialisation for it.
  }
  return sheet;
}

function formulaCell_(formula) {
  return { __formula: formula };
}

function ensureGuideSheet_() {
  var ss = getDb_();
  var sheet = ss.getSheetByName("Guide");
  if (!sheet) sheet = ss.insertSheet("Guide");
  var existing = sheet.getLastRow() > 1 ? sheet.getDataRange().getValues() : [];
  var legacyRows = [];
  for (var ei = 1; ei < existing.length; ei++) {
    var section = String(existing[ei][0] || "");
    if (section.indexOf("LEGACY — ") === 0) {
      legacyRows.push([section, String(existing[ei][1] || "")]);
    }
  }
  var rows = [
    ["Section", "Guidance"],
    ["First principles", "Google Sheets is the database. The React app talks only to the Apps Script Web App API. Secrets live in Script Properties, never in a sheet cell or the browser."],
    ["Member status", "Active = a non-cancelled membership covers today. Expired = the latest membership end date has passed. Inactive = no membership yet or a future membership has not started. Cancelled = all memberships are cancelled."],
    ["Membership history", "Creating, renewing and extending always adds a new membership row. Prior rows are never edited except to mark a cancellation."],
    ["Billing", "Subtotal − discount + tax = total. Paid Amount is the sum of payments. Balance = total − paid. Payment status is Unpaid, Partial or Paid."],
    ["Cash vs revenue", "Collections are payments actually received (cash basis). Billed revenue is the total of invoices raised. Outstanding payments are receivable, not income."],
    ["WhatsApp manual", "The app opens wa.me with a prefilled message. That is logged as Opened, not Sent. A human must press send in WhatsApp. Use Confirm sent to record that the admin confirmed sending."],
    ["WhatsApp automatic", "Requires Meta WhatsApp Business Cloud API credentials, approved templates and customer consent. Configure the token in Apps Script Script Properties. Never claim delivery unless the API confirms acceptance."],
    ["Backups", "Google Drive copies are created by the daily maintenance trigger and can be run manually from Settings. Also export CSV/Excel reports for offline records."],
    ["Migration", "The original Excel workbook layout is migrated automatically: title/instruction rows are preserved in this guide, real records are mapped to canonical headers, blank template formula rows are ignored, and a backup is attempted before migration."],
    ["Security", "Passwords are PBKDF2-hashed with per-user salts. Sessions expire. Every sensitive operation checks the administrator role and permissions on the server. The frontend is never the source of authority."],
    ["Support", "If a sheet is renamed or a required column is deleted, run database initialization from the app (Super Admin → Settings → Data) or the Apps Script editor."],
  ];
  // Preserve imported legacy guidance verbatim, after the maintained guide.
  for (var lr = 0; lr < legacyRows.length; lr++) rows.push(legacyRows[lr]);

  sheet.clearContents();
  ensureSheetGridSize_(sheet, rows.length, 2);
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);
  try {
    sheet.getRange(1, 1, 1, 2).setFontWeight("bold").setBackground("#16301F").setFontColor("#E9F5EC");
    sheet.setColumnWidth(1, 220);
    sheet.setColumnWidth(2, 820);
    sheet.setFrozenRows(1);
    sheet.getRange(2, 1, rows.length - 1, 2).setVerticalAlignment("top").setWrap(true);
  } catch (err) { /* cosmetic */ }
  return sheet;
}

function ensureDashboardAndGuide() {
  ensureDashboardSheet_();
  ensureGuideSheet_();
}

/** Installed trigger entry point for daily upkeep and backups. */
function runDailyMaintenance() {
  var result = { statuses: null, backup: null, error: null };
  try {
    result.statuses = refreshMemberStatusesInternal_();
    reconcileDatabase_();
    result.invoices = recalcAllInvoices_();
    result.requestKeys = pruneRequestKeys_();
    result.sessions = pruneExpiredSessions_();
    var settings = readSettings_().values;
    if (settingBool_(settings, "backup_enabled", true)) {
      try {
        result.backup = createBackupCopy_("daily");
      } catch (err) {
        result.backup = { error: err.message };
      }
    }
  } catch (err) {
    result.error = err.message;
    console.error("Daily maintenance failed: " + err.message);
  }
  return result;
}

/** Convenience function for the Apps Script editor. */
function initializeDatabase() {
  var result = initializeDatabaseInternal_({});
  console.log(JSON.stringify(result, null, 2));
  return result;
}


// ============================================================
// File: Migration.gs
// ============================================================

/**
 * Google Sheets schema normalisation and workbook migration.
 *
 * The source workbook uses title rows + headers on row 3 and pre-filled formula
 * rows down to row 1003. Migration maps real records to the canonical schema,
 * ignores blank template rows, appends missing columns, preserves unknown
 * columns and records anomalies in `_Migration Issues`. Existing records are
 * never silently discarded.
 */

const NWG_SHEET_PRIMARY_HEADERS = {
  Members: "Member ID",
  Plans: "Plan Name",
  Memberships: "Membership ID",
  Invoices: "Invoice Number",
  Payments: "Payment ID",
  Expenses: "Expense ID",
  "Reminder Log": "Member ID",
  Admins: "Email",
  Sessions: "Session Hash",
  Settings: "Key",
  "Audit Log": "Action",
  "Request Keys": "Request Key",
  "_Meta": "Key",
  "_Migration Issues": "Sheet",
  Guide: "Section",
};

const NWG_TECH_ID_PREFIXES = {
  Members: "mem",
  Plans: "plan",
  Memberships: "ms",
  Invoices: "inv",
  Payments: "pay",
  Expenses: "exp",
  "Reminder Log": "rem",
  Admins: "adm",
  Sessions: "ses",
  "Audit Log": "aud",
};

const NWG_DATE_HEADERS = [
  "Date of Birth",
  "Joining Date",
  "Membership Start",
  "Expiry Date",
  "Start Date",
  "End Date",
  "Invoice Date",
  "Payment Date",
  "Expense Date",
  "Sent At",
  "Consent Date",
  "Cancelled At",
  "Deleted At",
  "Last Attempt At",
  "Last Login At",
  "Locked Until",
  "Expires At",
  "Last Seen At",
  "Revoked At",
  "Created At",
  "Updated At",
  "Timestamp",
];

const NWG_MONEY_HEADERS = [
  "Price",
  "Plan Price",
  "Discount",
  "Net Amount",
  "Subtotal",
  "Tax",
  "Total",
  "Paid Amount",
  "Balance",
  "Amount",
];

function inspectSheetState_(name, sheet) {
  var schema = NWG_SCHEMAS[name];
  if (!schema) return { needsMigration: false };
  var lastRow = sheet.getLastRow();
  if (lastRow === 0) return { needsMigration: true, empty: true };
  var lastCol = Math.max(1, sheet.getLastColumn());
  var top = sheet.getRange(1, 1, Math.min(lastRow, 15), lastCol).getValues();
  var found = findHeaderRow_(name, top);
  if (!found) {
    return {
      needsMigration: true,
      unidentifiable: true,
      warning:
        'Sheet "' +
        name +
        '" has data but its header row could not be identified. It was left untouched. Move the headers to row 1 or repair them, then initialize again.',
    };
  }
  if (found.rowIndex === 0) {
    var missing = [];
    for (var i = 0; i < schema.length; i++) {
      if (getHeaderColumnIndex_(found.headers, schema[i]) === -1) missing.push(schema[i]);
    }
    if (missing.length === 0) return { needsMigration: false, headerRow: 1 };
  }
  return { needsMigration: true, headerRow: found.rowIndex + 1, mapping: found.mapping };
}

function findHeaderRow_(name, values) {
  var schema = NWG_SCHEMAS[name];
  var primary = NWG_SHEET_PRIMARY_HEADERS[name] || (schema && schema[0]);
  var best = null;
  var limit = Math.min(values.length, 15);
  for (var r = 0; r < limit; r++) {
    var headers = (values[r] || []).map(function (h) {
      return String(h === null || h === undefined ? "" : h).trim();
    });
    var mapping = buildHeaderMapping_(name, headers);
    var keys = Object.keys(mapping);
    if (!keys.length) continue;
    var score = keys.length;
    if (primary && getHeaderColumnIndex_(headers, primary) !== -1) score += 8;
    var nonEmpty = headers.filter(function (h) { return !!h; }).length;
    if (nonEmpty === 0) continue;
    if (!best || score > best.score) best = { rowIndex: r, headers: headers, mapping: mapping, score: score };
  }
  return best;
}

function buildHeaderMapping_(name, oldHeaders) {
  var schema = NWG_SCHEMAS[name] || [];
  var aliases = NWG_HEADER_ALIASES[name] || {};
  var used = {};
  var mapping = {};
  for (var i = 0; i < schema.length; i++) {
    var newHeader = schema[i];
    var candidates = [newHeader].concat(aliases[newHeader] || []);
    var found = -1;
    for (var c = 0; c < candidates.length && found === -1; c++) {
      var wanted = normalizeHeader_(candidates[c]);
      for (var h = 0; h < oldHeaders.length; h++) {
        if (used[h]) continue;
        if (normalizeHeader_(oldHeaders[h]) === wanted) {
          found = h;
          break;
        }
      }
    }
    if (found !== -1) {
      mapping[newHeader] = found;
      used[found] = true;
    }
  }
  return mapping;
}

function ensureCanonicalSheet_(name, options) {
  options = options || {};
  var ss = getDb_();
  var schema = NWG_SCHEMAS[name];
  if (!schema) return { created: false, migrated: false, warning: "" };
  var sheet = ss.getSheetByName(name);
  var created = false;
  if (!sheet) {
    sheet = ss.insertSheet(name);
    created = true;
  }

  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(1, sheet.getLastColumn());

  if (lastRow === 0) {
    writeCanonicalHeader_(sheet, schema);
    setSheetFormatting_(name, sheet);
    return { created: created, migrated: true, warning: "" };
  }

  var top = sheet.getRange(1, 1, Math.min(lastRow, 15), lastCol).getValues();
  var found = findHeaderRow_(name, top);

  // Unidentifiable non-empty sheet: leave untouched instead of risking data loss.
  if (!found) {
    recordMigrationIssue_(name, 1, "Header row could not be identified; sheet left untouched.", safeJson_(top.slice(0, 5), 4000));
    return {
      created: created,
      migrated: false,
      warning:
        'Sheet "' +
        name +
        '" could not be migrated automatically because its header row was not recognised. Existing data was preserved. Repair the headers (or move them to row 1) and initialize again.',
    };
  }

  // Legacy title rows: preserve the instructional text in the Guide sheet.
  if (found.rowIndex > 0) {
    var guidanceRows = [];
    for (var g = 0; g < found.rowIndex; g++) {
      var row = top[g] || [];
      var parts = [];
      for (var c = 0; c < row.length; c++) {
        if (!isBlankValue_(row[c])) parts.push(String(row[c]).trim());
      }
      if (parts.length) guidanceRows.push(parts.join(" | "));
    }
    if (guidanceRows.length) appendLegacyGuidance_(name, guidanceRows);
    if (name === "Settings") {
      migrateLegacySettings_(sheet, found);
    } else {
      migrateLegacyTable_(name, sheet, found, schema);
    }
    setSheetFormatting_(name, sheet);
    return { created: created, migrated: true, warning: "" };
  }

  // Canonical header is already row 1. Append only missing schema columns so
  // no existing data or extra user columns are ever destroyed.
  var missing = [];
  for (var m = 0; m < schema.length; m++) {
    if (getHeaderColumnIndex_(found.headers, schema[m]) === -1) missing.push(schema[m]);
  }
  if (missing.length) {
    appendMissingColumns_(name, sheet, found.headers, missing);
    setSheetFormatting_(name, sheet);
    return { created: created, migrated: true, warning: "" };
  }

  setSheetFormatting_(name, sheet);
  return { created: created, migrated: false, warning: "" };
}

function writeCanonicalHeader_(sheet, schema) {
  sheet.clearContents();
  try { sheet.clearFormats(); } catch (err) { /* ignore */ }
  sheet.getRange(1, 1, 1, schema.length).setValues([schema.map(function (h) { return safeForSheet_(h); })]);
}

function migrateLegacyTable_(name, sheet, found, schema) {
  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(1, sheet.getLastColumn());
  var data = lastRow > found.rowIndex + 1
    ? sheet.getRange(found.rowIndex + 2, 1, lastRow - found.rowIndex - 1, lastCol).getValues()
    : [];
  var oldHeaders = found.headers;
  var mapping = found.mapping;
  var canonicalHeaders = schema.slice();
  var extraHeaders = [];
  for (var h = 0; h < oldHeaders.length; h++) {
    var oldHeader = oldHeaders[h];
    if (!oldHeader) continue;
    if (getHeaderColumnIndex_(schema, oldHeader) !== -1) continue;
    var hasData = false;
    for (var d = 0; d < data.length; d++) {
      if (!isBlankValue_(data[d][h])) { hasData = true; break; }
    }
    if (hasData) extraHeaders.push(oldHeader);
  }
  var allHeaders = canonicalHeaders.concat(extraHeaders);

  var now = new Date();
  var seen = {};
  var rows = [];
  var issues = 0;

  for (var r = 0; r < data.length; r++) {
    var oldRow = data[r];
    var oldObj = {};
    var any = false;
    for (var c = 0; c < oldHeaders.length; c++) {
      if (!oldHeaders[c]) continue;
      oldObj[oldHeaders[c]] = oldRow[c];
      if (!isBlankValue_(oldRow[c])) any = true;
    }
    if (!any) continue;
    if (shouldSkipLegacyRow_(name, oldObj)) continue;

    var record = {};
    for (var s = 0; s < schema.length; s++) {
      var newHeader = schema[s];
      var idx = mapping[newHeader];
      record[newHeader] = idx === undefined ? defaultValueForHeader_(name, newHeader, now) : oldRow[idx];
    }
    for (var e = 0; e < extraHeaders.length; e++) {
      var extraHeader = extraHeaders[e];
      var oldIdx = getHeaderColumnIndex_(oldHeaders, extraHeader);
      record[extraHeader] = oldIdx === -1 ? "" : oldRow[oldIdx];
    }

    normalizeMigratedRecord_(name, record, now, found.rowIndex + r + 2);

    var key = migrationBusinessKey_(name, record);
    if (key) {
      if (seen[key]) {
        issues++;
        recordMigrationIssue_(
          name,
          found.rowIndex + r + 2,
          "Duplicate business key " + key + " — duplicate row preserved in this log and skipped from the live table.",
          oldObj
        );
        continue;
      }
      seen[key] = true;
    }

    var values = [];
    for (var a = 0; a < allHeaders.length; a++) values.push(safeForSheet_(record[allHeaders[a]]));
    rows.push(values);
  }

  sheet.clearContents();
  try { sheet.clearFormats(); } catch (err) { /* ignore */ }
  ensureSheetGridSize_(sheet, rows.length + 1, allHeaders.length);
  sheet.getRange(1, 1, 1, allHeaders.length).setValues([allHeaders.map(function (h) { return safeForSheet_(h); })]);
  if (rows.length) sheet.getRange(2, 1, rows.length, allHeaders.length).setValues(rows);
  if (issues) {
    recordMigrationIssue_(name, "", issues + " duplicate row(s) were skipped from the live table. See earlier rows for details.", "");
  }
}

function migrateLegacySettings_(sheet, found) {
  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(1, sheet.getLastColumn());
  var data = lastRow > found.rowIndex + 1
    ? sheet.getRange(found.rowIndex + 2, 1, lastRow - found.rowIndex - 1, lastCol).getValues()
    : [];
  var keyIdx = -1;
  var valIdx = -1;
  for (var h = 0; h < found.headers.length; h++) {
    var nh = normalizeHeader_(found.headers[h]);
    if (keyIdx === -1 && (nh === "setting" || nh === "key")) keyIdx = h;
    if (valIdx === -1 && (nh === "value" || nh === "settingvalue")) valIdx = h;
  }
  if (keyIdx === -1) keyIdx = 0;
  if (valIdx === -1) valIdx = 1;

  var now = new Date();
  var records = [];
  var seen = {};
  for (var r = 0; r < data.length; r++) {
    var rawKey = String(data[r][keyIdx] === null || data[r][keyIdx] === undefined ? "" : data[r][keyIdx]).trim();
    if (!rawKey) continue;
    var rawValue = data[r][valIdx] === null || data[r][valIdx] === undefined ? "" : data[r][valIdx];
    var key = NWG_LEGACY_SETTING_KEYS[rawKey.toLowerCase()] || rawKey;
    if (!/^[a-z0-9_]+$/i.test(key)) key = "legacy_" + normalizeHeader_(rawKey).slice(0, 60);
    if (key.indexOf("legacy_") === 0 && !NWG_LEGACY_SETTING_KEYS[rawKey.toLowerCase()]) {
      // Preserve unknown legacy settings without exposing them as active config.
      key = "legacy_" + normalizeHeader_(rawKey).slice(0, 60);
    }
    var value = normalizeLegacySettingValue_(key, rawValue);
    var def = findSettingDef_(key);
    if (seen[key]) {
      recordMigrationIssue_("Settings", found.rowIndex + r + 2, "Duplicate setting key " + key + " — last value kept.", { key: rawKey, value: rawValue });
    }
    seen[key] = true;
    // Replace an earlier duplicate in the output.
    for (var i = 0; i < records.length; i++) {
      if (records[i].Key === key) {
        records.splice(i, 1);
        break;
      }
    }
    records.push({
      Key: key,
      Value: String(value === null || value === undefined ? "" : value),
      Label: def ? def.label : rawKey,
      Description: def ? (def.description || "") : "Imported from the original workbook.",
      "Updated At": now,
      "Updated By": "migration",
    });
  }

  sheet.clearContents();
  try { sheet.clearFormats(); } catch (err) { /* ignore */ }
  var headers = NWG_SCHEMAS.Settings;
  ensureSheetGridSize_(sheet, records.length + 1, headers.length);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers.map(function (x) { return safeForSheet_(x); })]);
  if (records.length) {
    var rows = records.map(function (rec) {
      return headers.map(function (x) { return safeForSheet_(rec[x]); });
    });
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }
}

function findSettingDef_(key) {
  for (var i = 0; i < NWG_SETTING_DEFS.length; i++) {
    if (NWG_SETTING_DEFS[i].key === key) return NWG_SETTING_DEFS[i];
  }
  return null;
}

function normalizeLegacySettingValue_(key, value) {
  var v = String(value === null || value === undefined ? "" : value).trim();
  if (key === "currency") {
    var m = /^([A-Za-z]{3})/.exec(v);
    if (m) return m[1].toUpperCase();
    if (v.indexOf("₹") !== -1) return "INR";
    return v || "INR";
  }
  if (key === "reminder_send_hour") {
    var hm = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(v);
    if (hm) {
      var hour = Number(hm[1]);
      var suffix = (hm[3] || "").toLowerCase();
      if (suffix === "pm" && hour < 12) hour += 12;
      if (suffix === "am" && hour === 12) hour = 0;
      if (hour >= 0 && hour <= 23) return String(hour);
    }
    return "10";
  }
  if (key === "whatsapp_mode") {
    var low = v.toLowerCase();
    if (low.indexOf("both") !== -1 || (low.indexOf("manual") !== -1 && low.indexOf("auto") !== -1)) return "both";
    if (low.indexOf("auto") !== -1) return "automatic";
    if (low.indexOf("manual") !== -1) return "manual";
    return "manual";
  }
  if (key === "reminder_days_before" || key === "reminder_days_after") {
    try { return joinDayList_(v); } catch (err) { return key === "reminder_days_before" ? "5,2,0" : "3"; }
  }
  if (key === "reminder_on_expiry" || key === "reminder_require_consent" || key === "allow_advance_payments" || key === "backup_enabled") {
    return parseBool_(v, false) ? "true" : "false";
  }
  return v;
}

function shouldSkipLegacyRow_(name, oldObj) {
  function get() {
    for (var i = 0; i < arguments.length; i++) {
      var found = "";
      var wanted = normalizeHeader_(arguments[i]);
      for (var k in oldObj) {
        if (!Object.prototype.hasOwnProperty.call(oldObj, k)) continue;
        if (normalizeHeader_(k) === wanted && !isBlankValue_(oldObj[k])) { found = oldObj[k]; break; }
      }
      if (!isBlankValue_(found)) return found;
    }
    return "";
  }
  if (name === "Members") {
    return !get("Member ID") && !get("Full Name") && !get("Phone / WhatsApp", "Phone", "WhatsApp Number");
  }
  if (name === "Plans") return !get("Plan Name");
  if (name === "Memberships") return !get("Membership ID") && !get("Member ID") && !get("Plan Name", "Plan");
  if (name === "Invoices") return !get("Invoice No.", "Invoice Number") && !get("Member ID") && !get("Total (₹)", "Total", "Subtotal (₹)", "Subtotal");
  if (name === "Payments") return !get("Payment ID") && !get("Amount (₹)", "Amount") && !get("Invoice No.", "Invoice Number");
  if (name === "Expenses") return !get("Expense ID") && !get("Amount (₹)", "Amount") && !get("Description");
  if (name === "Reminder Log") return !get("Member ID") && !get("Phone", "WhatsApp Number");
  return false;
}

function migrationBusinessKey_(name, record) {
  if (name === "Members") return String(record["Member ID"] || "").trim().toLowerCase();
  if (name === "Plans") return String(record["Plan Name"] || "").trim().toLowerCase();
  if (name === "Memberships") return String(record["Membership ID"] || "").trim().toLowerCase();
  if (name === "Invoices") return String(record["Invoice Number"] || "").trim().toLowerCase();
  if (name === "Payments") return String(record["Payment ID"] || "").trim().toLowerCase();
  if (name === "Expenses") return String(record["Expense ID"] || "").trim().toLowerCase();
  if (name === "Reminder Log") return String(record.ID || "").trim().toLowerCase();
  return "";
}

function defaultValueForHeader_(name, header, now) {
  if (header === "ID") return generateTechId_(NWG_TECH_ID_PREFIXES[name] || "rec");
  if (header === "Created At" || header === "Updated At" || header === "Timestamp") return now;
  if (header === "Active") return "Yes";
  if (header === "WhatsApp Consent" || header === "Consent") return "No";
  if (header === "Must Change Password") return "Yes";
  if (header === "Role") return name === "Admins" ? "Admin" : "";
  if (header === "Status") return name === "Admins" ? "Active" : "";
  if (header === "Type" && name === "Memberships") return "New";
  if (header === "Attempt Count" || header === "Failed Attempts") return 0;
  if (NWG_MONEY_HEADERS.indexOf(header) !== -1) return 0;
  if (header === "Duration (Days)") return 0;
  return "";
}

function normalizeMigratedRecord_(name, record, now, sourceRow) {
  if (name === "Members") {
    if (!record["Member ID"]) {
      record["Member ID"] = "NWG-MIG-" + String(sourceRow).padStart(4, "0");
      recordMigrationIssue_(name, sourceRow, "Member ID was missing; generated " + record["Member ID"] + ".", record["Full Name"] || "");
    }
    var cc = "91";
    if (record.Phone) record.Phone = normalizeLocalPhone_(record.Phone, cc);
    if (!record["WhatsApp Number"] && record.Phone) record["WhatsApp Number"] = normalizePhone_(record.Phone, cc);
    if (record["WhatsApp Number"]) record["WhatsApp Number"] = normalizePhone_(record["WhatsApp Number"], cc);
    record["Joining Date"] = dateValue_(record["Joining Date"]) || now;
    record["Date of Birth"] = dateValue_(record["Date of Birth"]);
    record["Membership Start"] = dateValue_(record["Membership Start"]);
    record["Expiry Date"] = dateValue_(record["Expiry Date"]);
    record.Gender = optionalEnum_(record.Gender, NWG_GENDERS, "Gender", "");
    record["WhatsApp Consent"] = parseBool_(record["WhatsApp Consent"], false) ? "Yes" : "No";
    record["Consent Date"] = dateValue_(record["Consent Date"]);
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
    record["Updated At"] = record["Updated At"] instanceof Date ? record["Updated At"] : now;
    record["Deleted At"] = dateValue_(record["Deleted At"]);
  } else if (name === "Plans") {
    record["Plan Name"] = cleanText_(record["Plan Name"], 80);
    var dur = Number(record["Duration (Days)"]);
    record["Duration (Days)"] = isFinite(dur) && dur >= 0 ? Math.round(dur) : 0;
    record.Price = round2_(safeNumber_(record.Price));
    record.Active = parseBool_(record.Active, true) ? "Yes" : "No";
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
    record["Updated At"] = record["Updated At"] instanceof Date ? record["Updated At"] : now;
  } else if (name === "Memberships") {
    record["Start Date"] = dateValue_(record["Start Date"]);
    record["End Date"] = dateValue_(record["End Date"]);
    record["Plan Price"] = round2_(safeNumber_(record["Plan Price"]));
    record.Discount = round2_(safeNumber_(record.Discount));
    record["Net Amount"] = round2_(safeNumber_(record["Plan Price"]) - safeNumber_(record.Discount));
    record["Duration (Days)"] = Number(record["Duration (Days)"]) || (record["Start Date"] && record["End Date"] ? diffDays_(record["End Date"], record["Start Date"]) + 1 : 0);
    record.Type = optionalEnum_(record.Type, NWG_MEMBERSHIP_TYPES, "Type", record["Previous Membership ID"] ? "Renewal" : "New");
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
    record.Status = deriveMembershipStatus_(record);
  } else if (name === "Invoices") {
    record["Invoice Date"] = dateValue_(record["Invoice Date"]) || now;
    record.Subtotal = round2_(safeNumber_(record.Subtotal));
    record.Discount = round2_(safeNumber_(record.Discount));
    record.Tax = round2_(safeNumber_(record.Tax));
    var total = round2_(safeNumber_(record.Subtotal) - safeNumber_(record.Discount) + safeNumber_(record.Tax));
    if (!record.Total) record.Total = total; else record.Total = round2_(safeNumber_(record.Total));
    if (!record["Invoice Number"]) {
      record["Invoice Number"] = "INV-MIG-" + String(sourceRow).padStart(4, "0");
      recordMigrationIssue_(name, sourceRow, "Invoice number missing; generated " + record["Invoice Number"] + ".", record["Member ID"] || "");
    }
    record["Paid Amount"] = round2_(safeNumber_(record["Paid Amount"]));
    record.Balance = round2_(Math.max(0, safeNumber_(record.Total) - safeNumber_(record["Paid Amount"])));
    record["Payment Status"] = record.Balance <= 0 ? "Paid" : record["Paid Amount"] > 0 ? "Partial" : "Unpaid";
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
  } else if (name === "Payments") {
    record["Payment Date"] = dateValue_(record["Payment Date"]) || now;
    record.Amount = round2_(safeNumber_(record.Amount));
    record["Payment Method"] = optionalEnum_(record["Payment Method"], NWG_PAYMENT_METHODS, "Payment Method", "Other");
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
    if (!record["Payment ID"]) {
      record["Payment ID"] = "PAY-MIG-" + String(sourceRow).padStart(4, "0");
      recordMigrationIssue_(name, sourceRow, "Payment ID missing; generated " + record["Payment ID"] + ".", record["Invoice Number"] || "");
    }
  } else if (name === "Expenses") {
    record["Expense Date"] = dateValue_(record["Expense Date"]) || now;
    record.Amount = round2_(safeNumber_(record.Amount));
    record.Category = optionalEnum_(record.Category, NWG_EXPENSE_CATEGORIES, "Category", "Other");
    record["Payment Method"] = optionalEnum_(record["Payment Method"], NWG_PAYMENT_METHODS, "Payment Method", "Other");
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
  } else if (name === "Reminder Log") {
    record["Expiry Date"] = dateValue_(record["Expiry Date"]);
    record["Reminder Mode"] = optionalEnum_(record["Reminder Mode"], NWG_REMINDER_MODES, "Reminder Mode", "Manual");
    record.Status = optionalEnum_(record.Status, NWG_REMINDER_STATUSES, "Status", "Opened");
    record.Consent = parseBool_(record.Consent, false) ? "Yes" : "No";
    record["Sent At"] = dateValue_(record["Sent At"]);
    record["Created At"] = record["Created At"] instanceof Date ? record["Created At"] : now;
    record["Attempt Count"] = Number(record["Attempt Count"]) || 0;
  }
}

function appendMissingColumns_(name, sheet, existingHeaders, missing) {
  var schema = NWG_SCHEMAS[name];
  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(1, sheet.getLastColumn());
  var data = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  var startCol = Math.max(existingHeaders.length, lastCol) + 1;
  var now = new Date();
  var matrix = [];
  var headerRow = existingHeaders.slice();
  while (headerRow.length < startCol - 1) headerRow.push("");
  for (var m = 0; m < missing.length; m++) headerRow.push(missing[m]);
  sheet.getRange(1, 1, 1, headerRow.length).setValues([headerRow.map(function (h) { return safeForSheet_(h); })]);

  var phoneCol = getHeaderColumnIndex_(existingHeaders, "Phone");
  var waCol = getHeaderColumnIndex_(existingHeaders, "WhatsApp Number");
  for (var r = 0; r < data.length; r++) {
    var row = data[r];
    var any = false;
    for (var c = 0; c < row.length; c++) { if (!isBlankValue_(row[c])) { any = true; break; } }
    if (!any) continue;
    var newVals = [];
    for (var mi = 0; mi < missing.length; mi++) {
      var header = missing[mi];
      var value = defaultValueForHeader_(name, header, now);
      if (header === "WhatsApp Number" && phoneCol !== -1 && !isBlankValue_(row[phoneCol])) {
        value = normalizePhone_(row[phoneCol], "91");
      } else if (header === "Phone" && waCol !== -1 && !isBlankValue_(row[waCol])) {
        value = normalizeLocalPhone_(row[waCol], "91");
      } else if (header === "Member ID" && name === "Members") {
        value = "NWG-MIG-" + String(r + 2).padStart(4, "0");
      } else if (header === "Membership ID" && name === "Memberships") {
        value = "MS-MIG-" + String(r + 2).padStart(4, "0");
      } else if (header === "Invoice Number" && name === "Invoices") {
        value = "INV-MIG-" + String(r + 2).padStart(4, "0");
      } else if (header === "Payment ID" && name === "Payments") {
        value = "PAY-MIG-" + String(r + 2).padStart(4, "0");
      } else if (header === "Expense ID" && name === "Expenses") {
        value = "EXP-MIG-" + String(r + 2).padStart(4, "0");
      } else if (header === "Joining Date" && name === "Members") {
        value = now;
      } else if (header === "Plan Price" && name === "Memberships") {
        value = 0;
      } else if (header === "Net Amount" && name === "Memberships") {
        var pp = getHeaderColumnIndex_(existingHeaders, "Plan Price");
        var dd = getHeaderColumnIndex_(existingHeaders, "Discount");
        value = round2_((pp !== -1 ? safeNumber_(row[pp]) : 0) - (dd !== -1 ? safeNumber_(row[dd]) : 0));
      } else if (header === "Total" && name === "Invoices") {
        var st = getHeaderColumnIndex_(existingHeaders, "Subtotal");
        var di = getHeaderColumnIndex_(existingHeaders, "Discount");
        var tx = getHeaderColumnIndex_(existingHeaders, "Tax");
        value = round2_((st !== -1 ? safeNumber_(row[st]) : 0) - (di !== -1 ? safeNumber_(row[di]) : 0) + (tx !== -1 ? safeNumber_(row[tx]) : 0));
      } else if (header === "Balance" && name === "Invoices") {
        var tt = getHeaderColumnIndex_(existingHeaders, "Total");
        var pd = getHeaderColumnIndex_(existingHeaders, "Paid Amount");
        value = round2_(Math.max(0, (tt !== -1 ? safeNumber_(row[tt]) : 0) - (pd !== -1 ? safeNumber_(row[pd]) : 0)));
      } else if (header === "Payment Status" && name === "Invoices") {
        var bal = getHeaderColumnIndex_(existingHeaders, "Balance");
        var paid = getHeaderColumnIndex_(existingHeaders, "Paid Amount");
        value = bal !== -1 && safeNumber_(row[bal]) <= 0 ? "Paid" : paid !== -1 && safeNumber_(row[paid]) > 0 ? "Partial" : "Unpaid";
      }
      newVals.push(safeForSheet_(value));
    }
    matrix.push(newVals);
  }
  if (matrix.length) {
    ensureSheetGridSize_(sheet, data.length + 1, startCol + missing.length - 1);
    sheet.getRange(2, startCol, matrix.length, missing.length).setValues(matrix);
  }
}

function ensureSheetGridSize_(sheet, rows, cols) {
  try {
    if (sheet.getMaxRows() < rows) sheet.insertRowsAfter(sheet.getMaxRows(), rows - sheet.getMaxRows());
    if (sheet.getMaxColumns() < cols) sheet.insertColumnsAfter(sheet.getMaxColumns(), cols - sheet.getMaxColumns());
  } catch (err) {
    // Grid usually auto-expands on setValues; ignore if not supported.
  }
}

function appendLegacyGuidance_(source, lines) {
  if (!lines || !lines.length) return;
  var ss = getDb_();
  var sheet = ss.getSheetByName("Guide");
  if (!sheet) sheet = ss.insertSheet("Guide");
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, 2).setValues([["Section", "Guidance"]]);
  }
  var existing = sheet.getLastRow() > 1 ? sheet.getDataRange().getValues() : [];
  var existingSet = {};
  for (var i = 1; i < existing.length; i++) {
    existingSet[String(existing[i][0] || "") + "\u0000" + String(existing[i][1] || "")] = true;
  }
  var rows = [];
  for (var l = 0; l < Math.min(lines.length, 20); l++) {
    var text = cleanText_(lines[l], 2000);
    if (!text) continue;
    var section = "LEGACY — " + source + " — line " + (l + 1);
    var key = section + "\u0000" + text;
    if (existingSet[key]) continue;
    rows.push([section, text]);
  }
  if (rows.length) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, 2).setValues(rows);
  }
}

function setSheetFormatting_(name, sheet) {
  var info = sheetHeaderMap_(sheet);
  var headers = info.headers;
  var maxRows = Math.max(sheet.getMaxRows(), 2);
  try {
    sheet.setFrozenRows(1);
  } catch (err) { /* ignore */ }

  // Header style.
  try {
    var headerRange = sheet.getRange(1, 1, 1, Math.max(1, headers.length));
    headerRange
      .setFontWeight("bold")
      .setBackground("#16301F")
      .setFontColor("#E9F5EC")
      .setVerticalAlignment("middle")
      .setWrap(true);
    sheet.setRowHeight(1, 34);
  } catch (err) { /* ignore */ }

  var widths = {
    ID: 110,
    "Member ID": 120,
    "Full Name": 210,
    Gender: 90,
    Phone: 130,
    "WhatsApp Number": 150,
    Address: 300,
    "Date of Birth": 120,
    "Joining Date": 120,
    "Current Plan": 130,
    "Membership Start": 130,
    "Expiry Date": 120,
    Status: 110,
    "Emergency Contact": 170,
    "Profile Image URL": 200,
    Notes: 280,
    "WhatsApp Consent": 140,
    "Plan Name": 150,
    "Duration (Days)": 120,
    Price: 110,
    Active: 80,
    Description: 300,
    "Membership ID": 140,
    Plan: 140,
    Type: 100,
    "Start Date": 120,
    "End Date": 120,
    "Plan Price": 110,
    Discount: 100,
    "Net Amount": 120,
    "Previous Membership ID": 170,
    "Invoice Number": 150,
    "Invoice Date": 120,
    "Member ID ": 120,
    "Membership ID ": 150,
    Subtotal: 110,
    Tax: 90,
    Total: 110,
    "Paid Amount": 110,
    Balance: 110,
    "Payment Status": 120,
    "Payment ID": 130,
    "Payment Date": 120,
    Amount: 110,
    "Payment Method": 130,
    "Transaction Reference": 190,
    "Received By": 140,
    "Expense ID": 130,
    "Expense Date": 120,
    Category: 140,
    "Recorded By": 140,
    "Reminder Type": 150,
    "Reminder Mode": 120,
    "Sent At": 150,
    Consent: 90,
    "Error Details": 240,
    "Provider Message ID": 190,
    Email: 230,
    Role: 110,
    Permissions: 260,
    "Must Change Password": 150,
    "Last Login At": 150,
    "Failed Attempts": 120,
    "Locked Until": 150,
  };
  for (var c = 0; c < headers.length; c++) {
    var h = headers[c];
    if (!h) continue;
    try {
      sheet.setColumnWidth(c + 1, widths[h] || (h.indexOf("Name") !== -1 ? 190 : 140));
    } catch (err) { /* ignore */ }
  }

  // Number formats.
  for (var f = 0; f < headers.length; f++) {
    var header = headers[f];
    if (!header) continue;
    try {
      if (NWG_DATE_HEADERS.indexOf(header) !== -1) {
        var isTimeField = header === "Sent At" || header === "Last Attempt At" || header === "Last Login At" || header === "Created At" || header === "Updated At" || header === "Timestamp" || header === "Expires At" || header === "Last Seen At" || header === "Revoked At" || header === "Locked Until";
        sheet.getRange(2, f + 1, maxRows - 1, 1).setNumberFormat(isTimeField ? "yyyy-mm-dd hh:mm" : "yyyy-mm-dd");
      } else if (NWG_MONEY_HEADERS.indexOf(header) !== -1) {
        sheet.getRange(2, f + 1, maxRows - 1, 1).setNumberFormat("#,##0.00");
      } else if (header === "Phone" || header === "WhatsApp Number" || header.indexOf("ID") !== -1 || header.indexOf("Number") !== -1) {
        sheet.getRange(2, f + 1, maxRows - 1, 1).setNumberFormat("@");
      }
    } catch (err) { /* ignore */ }
  }

  // Data validation lists.
  var lists = {
    Gender: NWG_GENDERS,
    Status: name === "Members" ? NWG_MEMBER_STATUSES : name === "Memberships" ? ["Active", "Expired", "Cancelled"] : name === "Admins" ? ["Active", "Disabled"] : name === "Reminder Log" ? NWG_REMINDER_STATUSES : null,
    "Payment Status": NWG_PAYMENT_STATUSES,
    Active: ["Yes", "No"],
    "Payment Method": NWG_PAYMENT_METHODS,
    Category: NWG_EXPENSE_CATEGORIES,
    Role: ["Super Admin", "Admin"],
    Type: NWG_MEMBERSHIP_TYPES,
    "Reminder Mode": NWG_REMINDER_MODES,
    Consent: ["Yes", "No"],
    "WhatsApp Consent": ["Yes", "No"],
  };
  for (var l = 0; l < headers.length; l++) {
    var list = lists[headers[l]];
    if (!list) continue;
    try {
      var rule = SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(true).build();
      sheet.getRange(2, l + 1, maxRows - 1, 1).setDataValidation(rule);
    } catch (err) { /* ignore */ }
  }

  // Hide technical/secret columns.
  var hide = {
    Admins: ["Password Hash"],
    Sessions: ["Session Hash"],
    Members: ["ID"],
    Memberships: ["ID"],
    Invoices: ["ID"],
    Payments: ["ID"],
    Expenses: ["ID"],
    Plans: ["ID"],
    "Reminder Log": ["ID"],
    "Audit Log": ["ID"],
  };
  if (hide[name]) {
    for (var hh = 0; hh < hide[name].length; hh++) {
      var col = getHeaderColumnIndex_(headers, hide[name][hh]);
      if (col !== -1) {
        try { sheet.hideColumns(col + 1); } catch (err) { /* ignore */ }
      }
    }
  }

  // Status conditional formatting.
  var statusCol = getHeaderColumnIndex_(headers, "Status");
  if (statusCol !== -1) {
    try {
      var rng = sheet.getRange(2, statusCol + 1, maxRows - 1, 1);
      var rules = sheet.getConditionalFormatRules().filter(function (r) {
        var a1 = r.getRanges().map(function (x) { return x.getA1Notation(); }).join(",");
        return a1.indexOf(columnLetter_(statusCol) + "2") !== 0;
      });
      rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Active").setBackground("#DDF5C7").setFontColor("#1F4A2B").setRanges([rng]).build());
      rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Expired").setBackground("#FBE0DE").setFontColor("#7A211D").setRanges([rng]).build());
      rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Cancelled").setBackground("#F1E8D8").setFontColor("#6B4D16").setRanges([rng]).build());
      sheet.setConditionalFormatRules(rules);
    } catch (err) { /* ignore */ }
  }
}


// ============================================================
// File: Auth.gs
// ============================================================

/**
 * Authentication, sessions, administrator accounts and permissions.
 *
 * Passwords are stored as PBKDF2-HMAC-SHA256 hashes with per-user salts.
 * Session tokens are returned once and only their SHA-256 hashes are stored.
 * Every sensitive API call re-checks the administrator record in the sheet, so
 * permissions cannot be bypassed by editing the frontend.
 */

const NWG_SESSION_TOKEN_PROPERTY = "SESSION_TOKEN";
const NWG_SETUP_TOKEN_PROPERTY = "SETUP_TOKEN";
const NWG_WHATSAPP_TOKEN_PROPERTY = "WHATSAPP_ACCESS_TOKEN";

function hmacSha256Bytes_(dataBytes, keyBytes) {
  var sig = Utilities.computeHmacSha256Signature(dataBytes, keyBytes);
  var out = [];
  for (var i = 0; i < sig.length; i++) out.push(sig[i] < 0 ? sig[i] + 256 : sig[i]);
  return out;
}

function pbkdf2Sha256_(password, saltHex, iterations, keyLength) {
  var salt = fromHex_(saltHex);
  var key = utf8Bytes_(password);
  var dkLen = keyLength || 32;
  var blockCount = Math.ceil(dkLen / 32);
  var out = [];
  for (var block = 1; block <= blockCount; block++) {
    var blockBytes = salt.concat([
      (block >>> 24) & 0xff,
      (block >>> 16) & 0xff,
      (block >>> 8) & 0xff,
      block & 0xff,
    ]);
    var u = hmacSha256Bytes_(blockBytes, key);
    var t = u.slice();
    for (var i = 1; i < iterations; i++) {
      u = hmacSha256Bytes_(u, key);
      for (var j = 0; j < t.length; j++) t[j] ^= u[j];
    }
    out = out.concat(t);
  }
  return toHex_(out.slice(0, dkLen));
}

function passwordIterations_() {
  var n = Number(getScriptProp_("PASSWORD_ITERATIONS"));
  if (!isFinite(n) || n < 1000 || n > 100000) return NWG_PBKDF2_DEFAULT_ITERATIONS;
  return Math.round(n);
}

function hashPassword_(password) {
  var salt = randomHex_(16);
  var iterations = passwordIterations_();
  var hash = pbkdf2Sha256_(password, salt, iterations, 32);
  return "pbkdf2_sha256$" + iterations + "$" + salt + "$" + hash;
}

function verifyPassword_(password, stored) {
  var parts = String(stored || "").split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  var iterations = Number(parts[1]);
  if (!isFinite(iterations) || iterations < 1 || iterations > 200000) return false;
  var salt = parts[2];
  var expected = parts[3];
  if (!/^[0-9a-f]+$/i.test(salt) || !/^[0-9a-f]+$/i.test(expected)) return false;
  var actual = pbkdf2Sha256_(password, salt, iterations, expected.length / 2);
  return timingSafeEqual_(actual, expected);
}

function validatePassword_(password, settings, context) {
  var minLength = settingInt_({ password_min_length: settings ? settings.password_min_length : "" }, "password_min_length", 10);
  var p = String(password === null || password === undefined ? "" : password);
  if (p.length < minLength) {
    throw nwgError_("VALIDATION_ERROR", "Password must be at least " + minLength + " characters.", { field: "password" });
  }
  if (p.length > 128) {
    throw nwgError_("VALIDATION_ERROR", "Password must be 128 characters or fewer.", { field: "password" });
  }
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/[0-9]/.test(p) || !/[^A-Za-z0-9]/.test(p)) {
    throw nwgError_("VALIDATION_ERROR", "Password must include upper case, lower case, a number and a symbol.", { field: "password" });
  }
  if (context && context.email && p.toLowerCase().indexOf(String(context.email).toLowerCase().split("@")[0]) !== -1) {
    throw nwgError_("VALIDATION_ERROR", "Password must not contain the email name.", { field: "password" });
  }
  return p;
}

function normalizeEmail_(value) {
  var email = cleanText_(value, 160).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw nwgError_("VALIDATION_ERROR", "Enter a valid email address.", { field: "email" });
  }
  return email;
}

function parsePermissions_(value) {
  var raw = value;
  if (Array.isArray(raw)) return filterPermissionKeys_(raw);
  var s = String(raw === null || raw === undefined ? "" : raw).trim();
  if (!s) return [];
  if (s.charAt(0) === "[") {
    try {
      return filterPermissionKeys_(JSON.parse(s));
    } catch (err) {
      return [];
    }
  }
  return filterPermissionKeys_(s.split(","));
}

function filterPermissionKeys_(arr) {
  var valid = {};
  for (var i = 0; i < NWG_PERMISSION_DEFS.length; i++) valid[NWG_PERMISSION_DEFS[i].key] = true;
  var out = [];
  for (var j = 0; j < (arr || []).length; j++) {
    var key = String(arr[j]).trim();
    if (valid[key] && out.indexOf(key) === -1) out.push(key);
  }
  return out;
}

function allPermissionKeys_() {
  return NWG_PERMISSION_DEFS.map(function (p) { return p.key; });
}

function publicAdmin_(admin) {
  return {
    id: admin.ID || "",
    adminId: admin["Admin ID"] || "",
    fullName: admin["Full Name"] || "",
    email: admin.Email || "",
    role: admin.Role || "Admin",
    status: admin.Status || "Active",
    permissions: admin.Role === "Super Admin" ? allPermissionKeys_() : parsePermissions_(admin.Permissions),
    mustChangePassword: parseBool_(admin["Must Change Password"], false),
    lastLoginAt: isoDateTime_(admin["Last Login At"]),
    createdAt: isoDateTime_(admin["Created At"]),
  };
}

function getAdminById_(adminId) {
  try {
    var table = readTable_("Admins");
    return findObjectBy_(table, "Admin ID", adminId);
  } catch (err) {
    return null;
  }
}

function getAdminByEmail_(email) {
  try {
    var table = readTable_("Admins");
    return findObjectBy_(table, "Email", email);
  } catch (err) {
    return null;
  }
}

function createSessionInternal_(admin, settings) {
  var token = generateToken_();
  var tokenHash = sha256Hex_(token);
  var now = new Date();
  var hours = settingInt_(settings || readSettings_().values, "session_hours", 12);
  var expires = new Date(now.getTime() + hours * 3600000);
  appendObject_("Sessions", {
    ID: generateTechId_("ses"),
    "Session Hash": tokenHash,
    "Admin ID": admin["Admin ID"],
    "Admin Name": admin["Full Name"],
    Role: admin.Role,
    "Created At": now,
    "Expires At": expires,
    "Last Seen At": now,
    "Revoked At": "",
  });
  return { token: token, tokenHash: tokenHash, expiresAt: expires };
}

function authenticateRequest_(body) {
  var token = cleanText_(body.sessionToken, 200);
  if (!token || token.length < 40) {
    throw nwgError_("UNAUTHENTICATED", "Please sign in to continue.");
  }
  var tokenHash = sha256Hex_(token);
  var sessions;
  try {
    sessions = readTable_("Sessions");
  } catch (err) {
    throw nwgError_("CONFIG_ERROR", "The session database is unavailable. Sign in again after initializing the database.");
  }
  var session = null;
  for (var i = sessions.objects.length - 1; i >= 0; i--) {
    var row = sessions.objects[i];
    if (String(row["Session Hash"] || "") === tokenHash) {
      session = row;
      break;
    }
  }
  if (!session) throw nwgError_("UNAUTHENTICATED", "Your session is invalid or has expired. Please sign in again.");
  if (!isBlankValue_(session["Revoked At"])) {
    throw nwgError_("SESSION_EXPIRED", "This session has been signed out. Please sign in again.");
  }
  var expires = session["Expires At"] instanceof Date ? session["Expires At"] : new Date(session["Expires At"]);
  if (!expires || isNaN(expires.getTime()) || expires.getTime() <= Date.now()) {
    throw nwgError_("SESSION_EXPIRED", "Your session has expired. Please sign in again.");
  }
  var admin = getAdminById_(session["Admin ID"]);
  if (!admin) throw nwgError_("UNAUTHENTICATED", "The administrator account for this session no longer exists.");
  if (String(admin.Status || "") !== "Active") {
    throw nwgError_("FORBIDDEN", "This administrator account has been disabled.");
  }

  // Throttle Last Seen writes to once every five minutes.
  try {
    var cache = CacheService.getScriptCache();
    var seenKey = "seen_" + tokenHash.slice(0, 24);
    if (!cache.get(seenKey)) {
      session["Last Seen At"] = new Date();
      updateObject_("Sessions", session);
      cache.put(seenKey, "1", 300);
    }
  } catch (err) { /* never block auth on a cosmetic timestamp */ }

  return {
    admin: publicAdmin_(admin),
    adminRecord: admin,
    session: session,
    tokenHash: tokenHash,
  };
}

function requirePermission_(auth, action) {
  if (!auth || !auth.admin) throw nwgError_("UNAUTHENTICATED", "Please sign in to continue.");
  if (auth.admin.role === "Super Admin") return true;
  var required = NWG_ACTION_PERMISSIONS[action];
  if (!required) throw nwgError_("FORBIDDEN", "This operation is not permitted.");
  if (required === "__super__") {
    throw nwgError_("FORBIDDEN", "Only a Super Admin can perform this operation.");
  }
  if (required === "dashboard") return true;
  if (auth.admin.permissions.indexOf(required) === -1) {
    throw nwgError_("FORBIDDEN", "You do not have permission to use this module. Ask a Super Admin to update your access.");
  }
  return true;
}

function authStatusInternal_() {
  var initialized = isDatabaseInitialized_();
  var admins = 0;
  var gymName = NWG_APP_NAME;
  var settings = null;
  if (initialized) {
    admins = countAdmins_();
    try {
      settings = readSettings_().values;
      gymName = settingValue_(settings, "gym_name", NWG_APP_NAME);
    } catch (err) { /* defaults */ }
  }
  return {
    appName: NWG_APP_NAME,
    gymName: gymName,
    version: NWG_APP_VERSION,
    schemaVersion: NWG_SCHEMA_VERSION,
    databaseInitialized: initialized,
    needsBootstrap: admins === 0,
    setupConfigured: !!getScriptProp_(NWG_SETUP_TOKEN_PROPERTY),
    setupInstructions:
      admins === 0 && !getScriptProp_(NWG_SETUP_TOKEN_PROPERTY)
        ? "Set a strong SETUP_TOKEN in Apps Script → Project Settings → Script Properties, then reload this page."
        : "",
    serverTime: new Date().toISOString(),
  };
}

function bootstrapAdminInternal_(body) {
  var setupToken = getScriptProp_(NWG_SETUP_TOKEN_PROPERTY);
  if (!setupToken) {
    throw nwgError_(
      "CONFIG_ERROR",
      "First-time setup is locked. In Apps Script, open Project Settings → Script Properties and add SETUP_TOKEN with a strong temporary value (for example a 40-character random string). Then try again."
    );
  }
  var provided = cleanText_(body.setupToken, 200);
  if (!provided || !timingSafeEqual_(provided, setupToken)) {
    throw nwgError_("FORBIDDEN", "The setup token is incorrect.");
  }

  var initResult = null;
  if (!isDatabaseInitialized_()) {
    initResult = initializeDatabaseInternal_({});
  }
  if (countAdmins_() > 0) {
    throw nwgError_("CONFLICT", "Setup has already been completed. Please sign in.");
  }

  var settings = readSettings_().values;
  var name = requireString_(body.fullName, "Full name", { minLength: 2, maxLength: 120 });
  var email = normalizeEmail_(body.email);
  var password = validatePassword_(body.password, settings, { email: email });

  var now = new Date();
  var admin = {
    ID: generateTechId_("adm"),
    "Admin ID": generateAdminId_(),
    "Full Name": name,
    Email: email,
    "Password Hash": hashPassword_(password),
    Role: "Super Admin",
    Status: "Active",
    Permissions: JSON.stringify(allPermissionKeys_()),
    "Must Change Password": "No",
    "Created At": now,
    "Updated At": now,
    "Last Login At": now,
    "Failed Attempts": 0,
    "Locked Until": "",
  };
  appendObject_("Admins", admin);
  deleteScriptProp_(NWG_SETUP_TOKEN_PROPERTY);

  var session = createSessionInternal_(admin, settings);
  logAuditInternal_(
    publicAdmin_(admin),
    "bootstrap",
    "Auth",
    admin["Admin ID"],
    "",
    { role: "Super Admin" },
    "Success",
    { note: "First Super Admin created. Setup token cleared." }
  );
  return {
    token: session.token,
    expiresAt: session.expiresAt.toISOString(),
    user: publicAdmin_(admin),
    initialized: !!initResult,
    initializationWarnings: initResult ? initResult.warnings : [],
  };
}

function loginInternal_(body) {
  if (!isDatabaseInitialized_()) {
    throw nwgError_("CONFIG_ERROR", "The database has not been initialized. Complete first-time setup first.");
  }
  var email = cleanText_(body.email, 160).toLowerCase();
  var password = String(body.password === null || body.password === undefined ? "" : body.password);
  if (!email || !password) {
    throw nwgError_("VALIDATION_ERROR", "Email and password are required.");
  }

  var cache = CacheService.getScriptCache();
  var attemptKey = "login_" + sha256Hex_(email).slice(0, 20);
  var attempts = Number(cache.get(attemptKey) || 0) + 1;
  cache.put(attemptKey, String(attempts), 900);
  if (attempts > 20) {
    throw nwgError_("RATE_LIMITED", "Too many sign-in attempts. Please wait 15 minutes and try again.");
  }

  var admin = getAdminByEmail_(email);
  var settings = readSettings_().values;
  var maxAttempts = settingInt_(settings, "login_max_attempts", 5);
  var lockMinutes = settingInt_(settings, "login_lock_minutes", 15);

  if (!admin) {
    logAuditInternal_(null, "login_failed", "Auth", email, "", "", "Denied", { reason: "Unknown email" });
    throw nwgError_("INVALID_CREDENTIALS", "Invalid email or password.");
  }
  if (String(admin.Status || "") !== "Active") {
    logAuditInternal_(publicAdmin_(admin), "login_blocked", "Auth", admin["Admin ID"], "", "", "Denied", { reason: "Disabled account" });
    throw nwgError_("FORBIDDEN", "This account is disabled. Contact a Super Admin.");
  }
  var lockedUntil = admin["Locked Until"] instanceof Date ? admin["Locked Until"] : admin["Locked Until"] ? new Date(admin["Locked Until"]) : null;
  if (lockedUntil && !isNaN(lockedUntil.getTime()) && lockedUntil.getTime() > Date.now()) {
    var mins = Math.max(1, Math.ceil((lockedUntil.getTime() - Date.now()) / 60000));
    throw nwgError_("RATE_LIMITED", "Too many failed attempts. Try again in " + mins + " minute(s).");
  }

  if (!verifyPassword_(password, admin["Password Hash"])) {
    var failed = (Number(admin["Failed Attempts"]) || 0) + 1;
    admin["Failed Attempts"] = failed;
    admin["Updated At"] = new Date();
    if (failed >= maxAttempts) {
      admin["Locked Until"] = new Date(Date.now() + lockMinutes * 60000);
    }
    updateObject_("Admins", admin);
    logAuditInternal_(publicAdmin_(admin), "login_failed", "Auth", admin["Admin ID"], "", "", "Denied", { attempts: failed });
    throw nwgError_("INVALID_CREDENTIALS", "Invalid email or password.");
  }

  admin["Failed Attempts"] = 0;
  admin["Locked Until"] = "";
  admin["Last Login At"] = new Date();
  admin["Updated At"] = new Date();
  updateObject_("Admins", admin);
  cache.remove(attemptKey);

  var session = createSessionInternal_(admin, settings);
  logAuditInternal_(publicAdmin_(admin), "login", "Auth", admin["Admin ID"], "", "", "Success", {});
  return {
    token: session.token,
    expiresAt: session.expiresAt.toISOString(),
    user: publicAdmin_(admin),
  };
}

function logoutInternal_(auth) {
  if (auth && auth.session) {
    auth.session["Revoked At"] = new Date();
    updateObject_("Sessions", auth.session);
    logAuditInternal_(auth.admin, "logout", "Auth", auth.admin.adminId, "", "", "Success", {});
  }
  return { loggedOut: true };
}

function meInternal_(auth) {
  return { user: auth.admin };
}

function changePasswordInternal_(auth, body) {
  var admin = getAdminById_(auth.admin.adminId);
  if (!admin) throw nwgError_("NOT_FOUND", "Administrator not found.");
  var current = String(body.currentPassword === null || body.currentPassword === undefined ? "" : body.currentPassword);
  var next = String(body.newPassword === null || body.newPassword === undefined ? "" : body.newPassword);
  if (!verifyPassword_(current, admin["Password Hash"])) {
    throw nwgError_("INVALID_CREDENTIALS", "The current password is incorrect.");
  }
  var settings = readSettings_().values;
  validatePassword_(next, settings, { email: admin.Email });
  if (verifyPassword_(next, admin["Password Hash"])) {
    throw nwgError_("VALIDATION_ERROR", "The new password must be different from the current password.", { field: "newPassword" });
  }
  admin["Password Hash"] = hashPassword_(next);
  admin["Must Change Password"] = "No";
  admin["Updated At"] = new Date();
  updateObject_("Admins", admin);
  revokeSessionsForAdmin_(admin["Admin ID"], auth.tokenHash);
  logAuditInternal_(publicAdmin_(admin), "change_password", "Auth", admin["Admin ID"], "", "", "Success", {});
  return { user: publicAdmin_(admin) };
}

function revokeSessionsForAdmin_(adminId, exceptHash) {
  var table = readTable_("Sessions");
  var now = new Date();
  for (var i = 0; i < table.objects.length; i++) {
    var row = table.objects[i];
    if (String(row["Admin ID"] || "") !== String(adminId)) continue;
    if (exceptHash && String(row["Session Hash"] || "") === String(exceptHash)) continue;
    if (!isBlankValue_(row["Revoked At"])) continue;
    row["Revoked At"] = now;
    updateObject_("Sessions", row);
  }
}

function getAdminsInternal_(auth) {
  var table = readTable_("Admins");
  var items = table.objects.map(function (row) {
    var p = publicAdmin_(row);
    p.failedAttempts = Number(row["Failed Attempts"]) || 0;
    p.lockedUntil = isoDateTime_(row["Locked Until"]);
    return p;
  });
  items.sort(function (a, b) {
    if (a.role === b.role) return a.fullName.localeCompare(b.fullName);
    return a.role === "Super Admin" ? -1 : 1;
  });
  return { items: items, permissions: NWG_PERMISSION_DEFS };
}

function assertEmailUnique_(email, exceptAdminId) {
  var existing = getAdminByEmail_(email);
  if (existing && String(existing["Admin ID"]) !== String(exceptAdminId || "")) {
    throw nwgError_("DUPLICATE", "An administrator with this email already exists.", { field: "email" });
  }
}

function countActiveSuperAdmins_(exceptAdminId) {
  var table = readTable_("Admins");
  var count = 0;
  for (var i = 0; i < table.objects.length; i++) {
    var row = table.objects[i];
    if (String(row["Admin ID"]) === String(exceptAdminId || "")) continue;
    if (row.Role === "Super Admin" && row.Status === "Active") count++;
  }
  return count;
}

function createAdminInternal_(auth, body) {
  var settings = readSettings_().values;
  var name = requireString_(body.fullName, "Full name", { minLength: 2, maxLength: 120 });
  var email = normalizeEmail_(body.email);
  assertEmailUnique_(email);
  var role = requireEnum_(body.role || "Admin", ["Admin", "Super Admin"], "Role");
  var password = validatePassword_(body.password, settings, { email: email });
  var permissions = role === "Super Admin" ? allPermissionKeys_() : filterPermissionKeys_(body.permissions || NWG_DEFAULT_ADMIN_PERMISSIONS);
  var now = new Date();
  var admin = {
    ID: generateTechId_("adm"),
    "Admin ID": generateAdminId_(),
    "Full Name": name,
    Email: email,
    "Password Hash": hashPassword_(password),
    Role: role,
    Status: "Active",
    Permissions: JSON.stringify(permissions),
    "Must Change Password": "Yes",
    "Created At": now,
    "Updated At": now,
    "Last Login At": "",
    "Failed Attempts": 0,
    "Locked Until": "",
  };
  appendObject_("Admins", admin);
  logAuditInternal_(auth.admin, "create_admin", "Admins", admin["Admin ID"], "", { email: email, role: role, permissions: permissions }, "Success", {});
  return { admin: publicAdmin_(admin), temporaryPassword: password };
}

function updateAdminInternal_(auth, body) {
  var adminId = requireString_(body.adminId, "Admin ID", { maxLength: 40 });
  var admin = getAdminById_(adminId);
  if (!admin) throw nwgError_("NOT_FOUND", "Administrator not found.");
  var before = publicAdmin_(admin);
  var now = new Date();

  if (body.fullName !== undefined) {
    admin["Full Name"] = requireString_(body.fullName, "Full name", { minLength: 2, maxLength: 120 });
  }
  if (body.email !== undefined) {
    var email = normalizeEmail_(body.email);
    assertEmailUnique_(email, adminId);
    admin.Email = email;
  }
  if (body.role !== undefined) {
    var role = requireEnum_(body.role, ["Admin", "Super Admin"], "Role");
    if (adminId === auth.admin.adminId && role !== "Super Admin") {
      throw nwgError_("CONFLICT", "You cannot remove your own Super Admin role.");
    }
    if (admin.Role === "Super Admin" && role !== "Super Admin" && countActiveSuperAdmins_(adminId) === 0) {
      throw nwgError_("CONFLICT", "At least one active Super Admin must remain.");
    }
    admin.Role = role;
  }
  if (body.status !== undefined) {
    var status = requireEnum_(body.status, ["Active", "Disabled"], "Status");
    if (adminId === auth.admin.adminId && status === "Disabled") {
      throw nwgError_("CONFLICT", "You cannot disable your own account.");
    }
    if (admin.Status === "Active" && status === "Disabled" && admin.Role === "Super Admin" && countActiveSuperAdmins_(adminId) === 0) {
      throw nwgError_("CONFLICT", "At least one active Super Admin must remain.");
    }
    admin.Status = status;
    if (status === "Disabled") revokeSessionsForAdmin_(adminId, null);
  }
  if (body.permissions !== undefined) {
    admin.Permissions = JSON.stringify(admin.Role === "Super Admin" ? allPermissionKeys_() : filterPermissionKeys_(body.permissions));
  }
  if (admin.Role === "Super Admin") {
    admin.Permissions = JSON.stringify(allPermissionKeys_());
  }
  if (body.password) {
    var settings = readSettings_().values;
    validatePassword_(body.password, settings, { email: admin.Email });
    admin["Password Hash"] = hashPassword_(body.password);
    admin["Must Change Password"] = "Yes";
    admin["Failed Attempts"] = 0;
    admin["Locked Until"] = "";
    revokeSessionsForAdmin_(adminId, adminId === auth.admin.adminId ? auth.tokenHash : null);
  }
  if (body.mustChangePassword !== undefined) {
    admin["Must Change Password"] = requireBool_(body.mustChangePassword, "Must change password") ? "Yes" : "No";
  }
  admin["Updated At"] = now;
  updateObject_("Admins", admin);
  logAuditInternal_(auth.admin, "update_admin", "Admins", adminId, before, publicAdmin_(admin), "Success", {});
  return { admin: publicAdmin_(admin) };
}

function pruneExpiredSessions_() {
  try {
    var table = readTable_("Sessions");
    if (table.objects.length < 150) return;
    var cutoff = Date.now() - 30 * 86400000;
    var toDelete = [];
    for (var i = 0; i < table.objects.length; i++) {
      var exp = table.objects[i]["Expires At"] instanceof Date ? table.objects[i]["Expires At"] : new Date(table.objects[i]["Expires At"]);
      if (exp && !isNaN(exp.getTime()) && exp.getTime() < cutoff) toDelete.push(table.objects[i].__row);
    }
    toDelete.sort(function (a, b) { return b - a; });
    for (var d = 0; d < toDelete.length; d++) table.sheet.deleteRow(toDelete[d]);
  } catch (err) { /* best effort */ }
}


// ============================================================
// File: Audit.gs
// ============================================================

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


// ============================================================
// File: Settings.gs
// ============================================================

/**
 * Business settings. Values are stored as strings in the Settings sheet and
 * validated against NWG_SETTING_DEFS. Secrets are never stored here.
 */

function publicSettings_(settings) {
  var out = {};
  for (var i = 0; i < NWG_SETTING_DEFS.length; i++) {
    var def = NWG_SETTING_DEFS[i];
    if (!def.public) continue;
    out[def.key] = settings[def.key];
  }
  return out;
}

function getSettingsInternal_(auth) {
  var bundle = readSettings_();
  var isSuper = auth.admin.role === "Super Admin";
  var values = isSuper ? bundle.values : publicSettings_(bundle.values);
  var defs = NWG_SETTING_DEFS.filter(function (def) {
    return isSuper || def.public;
  }).map(function (def) {
    return {
      key: def.key,
      label: def.label,
      group: def.group,
      type: def.type,
      options: def.options || null,
      min: def.min === undefined ? null : def.min,
      max: def.max === undefined ? null : def.max,
      required: !!def.required,
      system: !!def.system,
      public: !!def.public,
    };
  });
  return {
    settings: values,
    definitions: defs,
    groups: ["business", "reminders", "whatsapp", "billing", "security", "backup"],
    whatsappConfigured: !!getScriptProp_(NWG_WHATSAPP_TOKEN_PROPERTY),
    database: {
      spreadsheetId: getDb_().getId(),
      spreadsheetName: getDb_().getName(),
      schemaVersion: NWG_SCHEMA_VERSION,
      appVersion: NWG_APP_VERSION,
      spreadsheetUrl: getDb_().getUrl(),
    },
    backup: getBackupStatusInternal_(),
  };
}

function validateSettingInput_(def, raw) {
  var value;
  if (def.type === "bool") {
    value = requireBool_(raw, def.label) ? "true" : "false";
  } else if (def.type === "int") {
    value = String(requireInt_(raw, def.label, { min: def.min === undefined ? 0 : def.min, max: def.max }));
  } else if (def.type === "number") {
    value = String(money_(raw, def.label, { min: def.min === undefined ? 0 : def.min, max: def.max }));
  } else if (def.type === "dayList") {
    value = joinDayList_(raw);
  } else if (def.type === "enum") {
    value = requireEnum_(raw, def.options, def.label);
  } else if (def.key === "currency") {
    value = requireString_(raw, def.label, { maxLength: 3, pattern: /^[A-Za-z]{3}$/, patternMessage: "Currency must be a 3-letter ISO code." }).toUpperCase();
  } else if (def.key === "timezone") {
    value = requireString_(raw, def.label, { maxLength: 60 });
    try {
      Utilities.formatDate(new Date(), value, "yyyy");
    } catch (err) {
      throw nwgError_("VALIDATION_ERROR", "Timezone must be a valid IANA timezone such as Asia/Kolkata.", { field: def.key });
    }
  } else if (def.key === "invoice_prefix" || def.key === "member_id_prefix") {
    value = requireString_(raw, def.label, { maxLength: 12, pattern: /^[A-Za-z0-9_-]+$/, patternMessage: def.label + " may contain letters, numbers, hyphen and underscore only." });
  } else if (def.key === "whatsapp_country_code") {
    value = normalizeDigits_(raw);
    if (value.length < 1 || value.length > 4) throw nwgError_("VALIDATION_ERROR", "Country code must be 1 to 4 digits.", { field: def.key });
  } else if (def.key === "whatsapp_mode") {
    value = requireEnum_(raw, ["manual", "automatic", "both"], def.label);
  } else if (def.key === "whatsapp_phone_number_id") {
    value = optionalString_(raw, 60);
    if (value && !/^\d{5,}$/.test(value)) throw nwgError_("VALIDATION_ERROR", "WhatsApp phone number ID must be numeric.", { field: def.key });
  } else {
    value = requireString_(raw, def.label, { maxLength: def.maxLength || 500, optional: !def.required });
  }
  return value;
}

var NWG_SETTING_KEY_ALIASES = {
  address: "gym_address",
  contact_number: "gym_phone",
  phone: "gym_phone",
  email: "gym_email",
  upi: "gym_upi",
  gym_contact: "gym_phone",
  reminder_send_time: "reminder_send_hour",
};

function updateSettingsInternal_(auth, body) {
  var incoming = body.settings;
  if (!isPlainObject_(incoming)) {
    throw nwgError_("VALIDATION_ERROR", "settings must be an object of key/value pairs.");
  }
  var allowed = {};
  for (var i = 0; i < NWG_SETTING_DEFS.length; i++) {
    allowed[NWG_SETTING_DEFS[i].key] = NWG_SETTING_DEFS[i];
  }
  var keys = Object.keys(incoming);
  if (!keys.length) throw nwgError_("VALIDATION_ERROR", "No settings were provided.");
  var before = readSettings_().values;
  var validated = {};
  var rejected = [];
  for (var k = 0; k < keys.length; k++) {
    var rawKey = String(keys[k]);
    var key = NWG_SETTING_KEY_ALIASES[rawKey] || rawKey;
    var def = allowed[key];
    if (!def) {
      rejected.push(rawKey);
      continue;
    }
    if (def.system) {
      throw nwgError_("VALIDATION_ERROR", def.label + " is maintained by the system and cannot be edited.", { field: key });
    }
    validated[key] = validateSettingInput_(def, incoming[keys[k]]);
  }
  if (rejected.length) {
    throw nwgError_("VALIDATION_ERROR", "Unknown settings: " + rejected.join(", ") + ".", { field: rejected[0] });
  }

  // Business-critical consistency: tax cannot exceed 100, reminder hours sane.
  for (var vk in validated) {
    if (!Object.prototype.hasOwnProperty.call(validated, vk)) continue;
    updateSettingValue_(vk, validated[vk], auth.admin.fullName);
  }

  var after = readSettings_().values;
  logAuditInternal_(auth.admin, "update_settings", "Settings", "", before, after, "Success", { keys: Object.keys(validated) });
  return getSettingsInternal_(auth);
}


// ============================================================
// File: Plans.gs
// ============================================================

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


// ============================================================
// File: Members.gs
// ============================================================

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


// ============================================================
// File: Billing.gs
// ============================================================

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


// ============================================================
// File: Memberships.gs
// ============================================================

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


// ============================================================
// File: Expenses.gs
// ============================================================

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


// ============================================================
// File: Reports.gs
// ============================================================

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


// ============================================================
// File: WhatsApp.gs
// ============================================================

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


// ============================================================
// File: Backup.gs
// ============================================================

/**
 * Google Drive backups. Backups are copies of the whole spreadsheet, so every
 * sheet, formula and record is captured together.
 */

const NWG_BACKUP_FOLDER = "New Warriors Gym Backups";
const NWG_BACKUP_PREFIX = "NWG Backup — ";

function createBackupCopy_(reason) {
  var ss = getDb_();
  var file;
  try {
    file = DriveApp.getFileById(ss.getId());
  } catch (err) {
    throw nwgError_(
      "BACKUP_FAILED",
      "The spreadsheet file could not be opened in Google Drive. Check Drive permissions for the deploying account."
    );
  }
  var settings = readSettings_().values;
  var tz = getEffectiveTimezone_(settings);
  var stamp = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH-mm-ss");
  var label = (reason || "manual").replace(/[^a-z0-9-]/gi, "-").toLowerCase();
  var name = NWG_BACKUP_PREFIX + stamp + " (" + label + ")";

  var folder;
  var folders = DriveApp.getFoldersByName(NWG_BACKUP_FOLDER);
  if (folders.hasNext()) folder = folders.next();
  else folder = DriveApp.createFolder(NWG_BACKUP_FOLDER);

  var copy = file.makeCopy(name, folder);
  var payload = {
    fileId: copy.getId(),
    name: name,
    url: copy.getUrl(),
    createdAt: new Date().toISOString(),
    reason: reason || "manual",
  };

  updateSettingValue_("last_backup_at", payload.createdAt, "system");
  updateSettingValue_("last_backup_file", name, "system");
  updateSettingValue_("last_backup_url", payload.url, "system");

  try {
    pruneOldBackups_(folder, settingInt_(settings, "backup_retention_days", 14));
  } catch (err) {
    // Retention failure does not invalidate the backup that was just created.
  }

  return payload;
}

function pruneOldBackups_(folder, retentionDays) {
  var cutoff = Date.now() - Math.max(1, retentionDays) * 86400000;
  var files = folder.getFiles();
  var toDelete = [];
  while (files.hasNext()) {
    var f = files.next();
    var name = f.getName();
    if (name.indexOf(NWG_BACKUP_PREFIX) !== 0) continue;
    if (f.getDateCreated().getTime() < cutoff) toDelete.push(f);
  }
  for (var i = 0; i < toDelete.length; i++) {
    toDelete[i].setTrashed(true);
  }
}

function getBackupStatusInternal_() {
  var settings = readSettings_().values;
  return {
    enabled: settingBool_(settings, "backup_enabled", true),
    retentionDays: settingInt_(settings, "backup_retention_days", 14),
    lastBackupAt: settingValue_(settings, "last_backup_at", ""),
    lastBackupFile: settingValue_(settings, "last_backup_file", ""),
    lastBackupUrl: settingValue_(settings, "last_backup_url", ""),
    folderName: NWG_BACKUP_FOLDER,
  };
}


// ============================================================
// File: Code.gs
// ============================================================

/**
 * Web App entry points and API router.
 */
const NWG_PUBLIC_ACTIONS = {
  authStatus: function (body) { return authStatusInternal_(); },
  bootstrap: function (body) { return bootstrapAdminInternal_(body); },
  login: function (body) { return loginInternal_(body); },
  health: function () { return { status: "ok", name: NWG_APP_NAME, version: NWG_APP_VERSION }; },
};

const NWG_WRITE_ACTIONS = {
  bootstrap: true,
  createMember: true,
  updateMember: true,
  deleteMember: true,
  restoreMember: true,
  createPlan: true,
  updatePlan: true,
  createMembership: true,
  renewMembership: true,
  extendMembership: true,
  cancelMembership: true,
  createInvoice: true,
  createPayment: true,
  createExpense: true,
  updateExpense: true,
  deleteExpense: true,
  updateSettings: true,
  createAdmin: true,
  updateAdmin: true,
  changePassword: true,
  logout: true,
  initializeDatabase: true,
  runBackup: true,
  updateWhatsAppConfig: true,
  sendTestWhatsApp: true,
  processScheduledReminders: true,
  sendManualWhatsAppLink: true,
  confirmManualReminder: true,
};

const NWG_IDEMPOTENT_ACTIONS = {
  createMember: true,
  createMembership: true,
  renewMembership: true,
  extendMembership: true,
  createInvoice: true,
  createPayment: true,
  createExpense: true,
  createAdmin: true,
  sendManualWhatsAppLink: true,
};

const NWG_PASSWORD_CHANGE_EXEMPT = {
  me: true,
  logout: true,
  changePassword: true,
  getSettings: true,
};

function doGet(e) {
  var requestId = newRequestId_();
  try {
    var action = e && e.parameter && e.parameter.action ? String(e.parameter.action) : "health";
    if (action === "authStatus") {
      return jsonOutput_(apiSuccess_(authStatusInternal_(), requestId));
    }
    return jsonOutput_(
      apiSuccess_(
        {
          status: "ok",
          name: NWG_APP_NAME,
          version: NWG_APP_VERSION,
          message: "New Warriors Gym API is running. Send POST requests with a JSON action.",
          serverTime: new Date().toISOString(),
        },
        requestId
      )
    );
  } catch (err) {
    console.error("GET failed: " + (err && err.stack ? err.stack : err));
    return jsonOutput_(apiFailure_(err, requestId));
  }
}

function doPost(e) {
  var requestId = newRequestId_();
  var body = null;
  var action = "";
  var auth = null;
  var lock = null;
  var startedAt = Date.now();
  try {
    body = parseRequest_(e);
    action = requireString_(body.action, "Action", { maxLength: 60 });
    var isWrite = !!NWG_WRITE_ACTIONS[action];
    if (isWrite) {
      lock = LockService.getScriptLock();
      if (!lock.tryLock(25000)) {
        throw nwgError_("BUSY", "The database is busy with another update. Please try again in a moment.");
      }
    }

    var result;
    if (NWG_PUBLIC_ACTIONS[action]) {
      result = NWG_PUBLIC_ACTIONS[action](body);
    } else {
      auth = authenticateRequest_(body);
      if (auth.admin.mustChangePassword && !NWG_PASSWORD_CHANGE_EXEMPT[action]) {
        throw nwgError_("PASSWORD_CHANGE_REQUIRED", "Your account is using a temporary password. Change it before continuing.", { mustChangePassword: true });
      }
      requirePermission_(auth, action);
      result = dispatchAction_(action, auth, body);
    }

    var response = apiSuccess_(result, requestId);
    response.meta.durationMs = Date.now() - startedAt;
    return jsonOutput_(response);
  } catch (err) {
    if (!isNwgError_(err)) {
      console.error("Unhandled API error [" + action + "]: " + (err && err.stack ? err.stack : err));
    }
    var failure = apiFailure_(err, requestId);
    failure.meta.durationMs = Date.now() - startedAt;
    if (isNwgError_(err) && (err.code === "CONFLICT" || err.code === "DUPLICATE") && auth) {
      try {
        logAuditInternal_(auth.admin, action + "_rejected", "API", "", "", err.message, "Denied", { code: err.code });
      } catch (ignore) { /* never mask the real error */ }
    }
    return jsonOutput_(failure);
  } finally {
    if (lock) {
      try { lock.releaseLock(); } catch (ignore) { /* ignore */ }
    }
  }
}

function dispatchAction_(action, auth, body) {
  if (NWG_IDEMPOTENT_ACTIONS[action] && optionalString_(body.requestKey, 120)) {
    return withIdempotency_(action, auth, body, function () {
      return runAction_(action, auth, body);
    });
  }
  return runAction_(action, auth, body);
}

function runAction_(action, auth, body) {
  switch (action) {
    case "me":
      return meInternal_(auth);
    case "logout":
      return logoutInternal_(auth);
    case "changePassword":
      return changePasswordInternal_(auth, body);

    case "getDashboard":
      return getDashboardInternal_(auth, body);
    case "getMembers":
      return getMembersInternal_(auth, body);
    case "getMemberById":
      return getMemberByIdInternal_(auth, body);
    case "createMember":
      return createMemberInternal_(auth, body);
    case "updateMember":
      return updateMemberInternal_(auth, body);
    case "deleteMember":
      return deleteMemberInternal_(auth, body);
    case "restoreMember":
      return restoreMemberInternal_(auth, body);

    case "getPlans":
      return getPlansInternal_(auth, body);
    case "createPlan":
      return createPlanInternal_(auth, body);
    case "updatePlan":
      return updatePlanInternal_(auth, body);

    case "getMemberships":
      return getMembershipsInternal_(auth, body);
    case "getMembershipById":
      return getMembershipByIdInternal_(auth, body);
    case "createMembership":
      return createMembershipInternal_(auth, body, {});
    case "renewMembership":
      return renewMembershipInternal_(auth, body);
    case "extendMembership":
      return extendMembershipInternal_(auth, body);
    case "cancelMembership":
      return cancelMembershipInternal_(auth, body);

    case "getInvoices":
      return getInvoicesInternal_(auth, body);
    case "getInvoiceById":
      return getInvoiceByIdInternal_(auth, body);
    case "createInvoice":
      return createInvoiceInternalPublic_(auth, body);

    case "getPayments":
      return getPaymentsInternal_(auth, body);
    case "getPaymentById":
      return getPaymentByIdInternal_(auth, body);
    case "createPayment":
      return createPaymentInternalPublic_(auth, body);

    case "getExpenses":
      return getExpensesInternal_(auth, body);
    case "createExpense":
      return createExpenseInternal_(auth, body);
    case "updateExpense":
      return updateExpenseInternal_(auth, body);
    case "deleteExpense":
      return deleteExpenseInternal_(auth, body);

    case "getReports":
      return getReportsInternal_(auth, body);

    case "getSettings":
      return getSettingsInternal_(auth);
    case "updateSettings":
      return updateSettingsInternal_(auth, body);
    case "getBackupStatus":
      return { backup: getBackupStatusInternal_() };
    case "runBackup":
      return runBackupInternal_(auth);
    case "initializeDatabase":
      return runInitializationInternal_(auth);

    case "getAdmins":
      return getAdminsInternal_(auth);
    case "createAdmin":
      return createAdminInternal_(auth, body);
    case "updateAdmin":
      return updateAdminInternal_(auth, body);
    case "getAuditLogs":
      return getAuditLogsInternal_(auth, body);

    case "getReminderCandidates":
      return getReminderCandidatesInternal_(auth, body);
    case "sendManualWhatsAppLink":
      return sendManualWhatsAppLinkInternal_(auth, body);
    case "confirmManualReminder":
      return confirmManualReminderInternal_(auth, body);
    case "getReminderLogs":
      return getReminderLogsInternal_(auth, body);
    case "getWhatsAppStatus":
      return getWhatsAppStatusInternal_(auth, body);
    case "updateWhatsAppConfig":
      return updateWhatsAppConfigInternal_(auth, body);
    case "sendTestWhatsApp":
      return sendTestWhatsAppInternal_(auth, body);
    case "processScheduledReminders":
      return processScheduledRemindersInternal_({ force: parseBool_(body.force, false) });

    default:
      throw nwgError_("UNKNOWN_ACTION", "Unknown action: " + action + ".");
  }
}

function withIdempotency_(action, auth, body, fn) {
  var requestKey = optionalString_(body.requestKey, 120);
  var table = readTable_("Request Keys");
  var row = findObjectBy_(table, "Request Key", requestKey);
  if (row) {
    if (String(row["Admin ID"] || "") !== String(auth.admin.adminId || "")) {
      throw nwgError_("CONFLICT", "This request key was used by another administrator.", { field: "requestKey" });
    }
    if (String(row.Action || "") !== action) {
      throw nwgError_("CONFLICT", "This request key was already used for a different action.", { field: "requestKey" });
    }
    var replay = null;
    try {
      replay = JSON.parse(String(row["Response JSON"] || "null"));
    } catch (err) {
      replay = null;
    }
    if (replay !== null) return replay;
  }
  var result = fn();
  try {
    appendObject_("Request Keys", {
      "Request Key": requestKey,
      Action: action,
      "Admin ID": auth.admin.adminId,
      "Created At": new Date(),
      "Response JSON": truncate_(JSON.stringify(result), 45000),
    });
  } catch (err) {
    console.error("Could not store idempotency key: " + err.message);
  }
  return result;
}

function runBackupInternal_(auth) {
  var result = createBackupCopy_("manual");
  logAuditInternal_(auth.admin, "run_backup", "Settings", "", "", result, "Success", {});
  return { backup: result, status: getBackupStatusInternal_() };
}

function runInitializationInternal_(auth) {
  var result = initializeDatabaseInternal_({});
  logAuditInternal_(auth.admin, "initialize_database", "Settings", "", "", { warnings: result.warnings, migrated: result.sheetsMigrated }, "Success", {});
  return result;
}

function pruneRequestKeys_() {
  try {
    var table = readTable_("Request Keys");
    if (table.objects.length < 200) return { removed: 0 };
    var cutoff = Date.now() - 7 * 86400000;
    var rows = [];
    for (var i = 0; i < table.objects.length; i++) {
      var created = table.objects[i]["Created At"];
      var time = created instanceof Date ? created.getTime() : new Date(created).getTime();
      if (time && time < cutoff) rows.push(table.objects[i].__row);
    }
    rows.sort(function (a, b) { return b - a; });
    for (var r = 0; r < rows.length; r++) table.sheet.deleteRow(rows[r]);
    return { removed: rows.length };
  } catch (err) {
    return { removed: 0, error: err.message };
  }
}

