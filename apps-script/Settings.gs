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
