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
