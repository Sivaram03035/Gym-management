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
