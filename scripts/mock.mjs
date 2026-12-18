/**
 * Local Google Apps Script mock.
 *
 * This lets the REAL .gs backend run under Node for development and automated
 * testing. It is a development harness only: production always runs on Google
 * Apps Script with Google Sheets. The mock implements the subset of the Apps
 * Script services the backend uses, with optional JSON persistence on disk.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GS_DIR = path.resolve(__dirname, "..", "apps-script");

// Single bundled backend file (all modules concatenated into Code.gs).
export const GS_FILES = ["Code.gs"];

export const EXPORTED = [
  "doGet",
  "doPost",
  "initializeDatabase",
  "initializeDatabaseInternal_",
  "readTable_",
  "readSettings_",
  "getDb_",
  "setScriptProp_",
  "getScriptProp_",
  "deleteScriptProp_",
  "hashPassword_",
  "verifyPassword_",
  "createBackupCopy_",
  "runDailyMaintenance",
  "processScheduledReminders",
  "processScheduledRemindersInternal_",
  "refreshMemberStatusesInternal_",
  "reconcileDatabase_",
  "recalcAllInvoices_",
  "generateMemberId_",
  "generateInvoiceNumber_",
  "NWG_SCHEMAS",
  "NWG_DEFAULT_PLANS",
  "NWG_APP_VERSION",
  "NWG_SCHEMA_VERSION",
  "NWG_SETTING_DEFS",
];

function dateReplacer(key, value) {
  if (value instanceof Date) return { __nwgDate: value.toISOString() };
  return value;
}

function dateReviver(key, value) {
  if (value && typeof value === "object" && typeof value.__nwgDate === "string") {
    return new Date(value.__nwgDate);
  }
  return value;
}

export function emptyState() {
  return {
    props: {},
    spreadsheet: {
      id: "mock-spreadsheet-id",
      name: "New Warriors Gym Database",
      url: "https://docs.google.com/spreadsheets/d/mock-spreadsheet-id/edit",
      sheets: {},
    },
    drive: { files: {} },
  };
}

export function loadState(file) {
  if (!fs.existsSync(file)) return emptyState();
  const raw = fs.readFileSync(file, "utf8");
  if (!raw.trim()) return emptyState();
  return JSON.parse(raw, dateReviver);
}

export function saveState(state, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(state, dateReplacer, 2));
}

function isBlank(v) {
  return v === null || v === undefined || (typeof v === "string" && v === "");
}

function signBytes(buffer) {
  return Array.from(buffer, (b) => (b > 127 ? b - 256 : b));
}

function toBuffer(value) {
  if (Array.isArray(value)) return Buffer.from(value.map((b) => b & 0xff));
  if (value instanceof Uint8Array) return Buffer.from(value);
  return Buffer.from(String(value), "utf8");
}

function pad(n, width) {
  return String(n).padStart(width || 2, "0");
}

function makeUtilities() {
  const monthShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return {
    DigestAlgorithm: { SHA_256: "SHA_256", SHA_1: "SHA_1", MD5: "MD5" },
    Charset: { UTF_8: "UTF_8" },
    getUuid: () => crypto.randomUUID(),
    computeDigest(algorithm, value, _charset) {
      const algo = algorithm === "SHA_1" ? "sha1" : algorithm === "MD5" ? "md5" : "sha256";
      return signBytes(crypto.createHash(algo).update(toBuffer(value)).digest());
    },
    computeHmacSha256Signature(value, key) {
      const sig = crypto.createHmac("sha256", toBuffer(key)).update(toBuffer(value)).digest();
      return signBytes(sig);
    },
    base64Encode(value, _charset) {
      return toBuffer(value).toString("base64");
    },
    base64Decode(value) {
      return signBytes(Buffer.from(String(value), "base64"));
    },
    formatDate(date, tz, format) {
      const d = date instanceof Date ? date : new Date(date);
      if (!(d instanceof Date) || isNaN(d.getTime())) throw new Error("Invalid date");
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }).formatToParts(d);
      const get = (t) => (parts.find((p) => p.type === t) || {}).value || "";
      const monthIndex = Number(get("month")) - 1;
      const map = {
        yyyy: get("year"),
        MMM: monthShort[monthIndex] || "",
        MM: get("month"),
        dd: get("day"),
        HH: get("hour"),
        mm: get("minute"),
        ss: get("second"),
      };
      return String(format || "").replace(/yyyy|MMM|MM|dd|HH|mm|ss/g, (token) => map[token] ?? token);
    },
  };
}

function makeSheet(spreadsheetState, name) {
  if (!spreadsheetState.sheets[name]) {
    spreadsheetState.sheets[name] = { rows: [], maxRows: 1000, maxCols: 26 };
  }
  const data = spreadsheetState.sheets[name];
  const ensure = (maxRow, maxCol) => {
    while (data.rows.length < maxRow) data.rows.push([]);
    for (const row of data.rows) {
      while (row.length < maxCol) row.push("");
    }
    if (maxRow > data.maxRows) data.maxRows = maxRow;
    if (maxCol > data.maxCols) data.maxCols = maxCol;
  };
  const lastRow = () => {
    let last = 0;
    data.rows.forEach((row, idx) => {
      if (row && row.some((v) => !isBlank(v))) last = idx + 1;
    });
    return last;
  };
  const lastCol = () => {
    let last = 0;
    data.rows.forEach((row) => {
      if (!row) return;
      row.forEach((v, idx) => {
        if (!isBlank(v) && idx + 1 > last) last = idx + 1;
      });
    });
    return last;
  };

  const range = (row, col, numRows, numCols) => {
    const r = Math.max(1, Number(row) || 1);
    const c = Math.max(1, Number(col) || 1);
    const nr = Math.max(1, Number(numRows) || 1);
    const nc = Math.max(1, Number(numCols) || 1);
    const api = {
      getA1Notation: () => `${colLetter(c)}${r}:${colLetter(c + nc - 1)}${r + nr - 1}`,
      getValues() {
        const out = [];
        for (let i = 0; i < nr; i++) {
          const rowVals = [];
          for (let j = 0; j < nc; j++) {
            const v = data.rows[r - 1 + i] ? data.rows[r - 1 + i][c - 1 + j] : "";
            rowVals.push(v === null || v === undefined ? "" : v);
          }
          out.push(rowVals);
        }
        return out;
      },
      setValues(matrix) {
        if (!Array.isArray(matrix)) throw new Error("setValues requires a 2D array");
        ensure(r + nr - 1, c + nc - 1);
        for (let i = 0; i < matrix.length; i++) {
          for (let j = 0; j < matrix[i].length; j++) {
            let v = matrix[i][j];
            if (v === undefined || v === null) v = "";
            if (v instanceof Date && isNaN(v.getTime())) v = "";
            data.rows[r - 1 + i][c - 1 + j] = v;
          }
        }
        return api;
      },
      setValue(value) {
        return api.setValues([[value]]);
      },
      setFontSize: () => api,
      setFontWeight: () => api,
      setFontColor: () => api,
      setBackground: () => api,
      setVerticalAlignment: () => api,
      setWrap: () => api,
      setNumberFormat: () => api,
      setDataValidation: () => api,
      setBorder: () => api,
      merge: () => api,
    };
    return api;
  };

  const sheet = {
    getName: () => name,
    getLastRow: lastRow,
    getLastColumn: lastCol,
    getMaxRows: () => data.maxRows,
    getMaxColumns: () => data.maxCols,
    getRange: range,
    getDataRange: () => range(1, 1, Math.max(1, lastRow()), Math.max(1, lastCol())),
    appendRow(values) {
      const target = lastRow() + 1;
      range(target, 1, 1, Math.max(1, values.length)).setValues([values]);
      return sheet;
    },
    clearContents() {
      data.rows = [];
      return sheet;
    },
    clearFormats() {
      return sheet;
    },
    setFrozenRows() {},
    setRowHeight() {},
    setColumnWidth() {},
    hideColumns() {},
    showColumns() {},
    deleteRow(rowPosition) {
      data.rows.splice(rowPosition - 1, 1);
    },
    insertRowsAfter(_after, count) {
      data.maxRows += count;
    },
    insertRowsBefore(_before, count) {
      data.maxRows += count;
    },
    insertColumnsAfter(_after, count) {
      data.maxCols += count;
    },
    insertColumnsBefore(_before, count) {
      data.maxCols += count;
    },
    getConditionalFormatRules: () => [],
    setConditionalFormatRules() {},
    getSheetName: () => name,
  };
  return sheet;
}

function colLetter(n) {
  let letters = "";
  let x = n;
  while (x > 0) {
    const rem = (x - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    x = Math.floor((x - 1) / 26);
  }
  return letters;
}

function makeSpreadsheetApp(state) {
  const ss = () => state.spreadsheet;
  const getSheet = (name) => {
    if (!ss().sheets[name]) return null;
    return makeSheet(ss(), name);
  };
  return {
    BorderStyle: { SOLID: "SOLID", DASHED: "DASHED", DOTTED: "DOTTED" },
    getActiveSpreadsheet() {
      return makeSpreadsheet(ss());
    },
    openById(id) {
      if (String(id) !== String(ss().id)) {
        throw new Error("Spreadsheet not found: " + id);
      }
      return makeSpreadsheet(ss());
    },
    newDataValidation() {
      const builder = {
        requireValueInList: () => builder,
        setAllowInvalid: () => builder,
        build: () => ({ mockValidation: true }),
      };
      return builder;
    },
    newConditionalFormatRule() {
      const builder = {
        whenTextEqualTo: () => builder,
        whenTextContains: () => builder,
        setBackground: () => builder,
        setFontColor: () => builder,
        setRanges: (ranges) => {
          builder._ranges = ranges;
          return builder;
        },
        build: () => ({ getRanges: () => builder._ranges || [] }),
      };
      return builder;
    },
  };

  function makeSpreadsheet(spreadsheet) {
    return {
      getId: () => spreadsheet.id,
      getName: () => spreadsheet.name,
      getUrl: () => spreadsheet.url,
      getSheetByName: (name) => (spreadsheet.sheets[name] ? makeSheet(spreadsheet, name) : null),
      insertSheet(name) {
        if (spreadsheet.sheets[name]) throw new Error("A sheet with this name already exists: " + name);
        makeSheet(spreadsheet, name);
        return makeSheet(spreadsheet, name);
      },
      getSheets() {
        return Object.keys(spreadsheet.sheets).map((n) => makeSheet(spreadsheet, n));
      },
      deleteSheet(sheet) {
        delete spreadsheet.sheets[sheet.getName()];
      },
    };
  }

  function _unused() { return getSheet; }
}

function makeProperties(state) {
  const props = state.props;
  return {
    getScriptProperties() {
      return {
        getProperty: (key) => (Object.prototype.hasOwnProperty.call(props, key) ? props[key] : null),
        setProperty: (key, value) => {
          props[key] = String(value);
        },
        deleteProperty: (key) => {
          delete props[key];
        },
        getProperties: () => ({ ...props }),
        setProperties: (values, deleteAll) => {
          if (deleteAll) for (const k of Object.keys(props)) delete props[k];
          Object.assign(props, values);
        },
      };
    },
  };
}

function makeCache() {
  const store = new Map();
  const cache = {
    get(key) {
      const hit = store.get(key);
      if (!hit) return null;
      if (hit.expires < Date.now()) {
        store.delete(key);
        return null;
      }
      return hit.value;
    },
    put(key, value, seconds) {
      store.set(key, { value: String(value), expires: Date.now() + (seconds || 600) * 1000 });
    },
    remove(key) {
      store.delete(key);
    },
  };
  return { getScriptCache: () => cache, _store: store };
}

function makeLock() {
  return {
    getScriptLock() {
      return {
        tryLock: () => true,
        waitLock: () => {},
        releaseLock: () => {},
        hasLock: () => true,
      };
    },
    getUserLock() {
      return this.getScriptLock();
    },
  };
}

function makeDrive(state, spreadsheetState) {
  const files = state.drive.files;
  const makeFile = (id, name, extra) => {
    const fileState = files[id] || { id, name, url: `https://drive.google.com/file/d/${id}/view`, created: new Date().toISOString(), trashed: false };
    files[id] = fileState;
    return {
      getId: () => fileState.id,
      getName: () => fileState.name,
      getUrl: () => fileState.url,
      getDateCreated: () => new Date(fileState.created),
      setTrashed: (v) => {
        fileState.trashed = !!v;
        return true;
      },
      makeCopy(name, folder) {
        const id = "mock-copy-" + crypto.randomUUID();
        files[id] = { id, name: name || fileState.name + " copy", url: `https://drive.google.com/file/d/${id}/view`, created: new Date().toISOString(), trashed: false };
        return makeFile(id, name || fileState.name + " copy");
      },
      ...(extra || {}),
    };
  };
  const folders = {};
  return {
    getFileById(id) {
      if (!files[id] && String(id) === String(spreadsheetState.id)) {
        files[id] = { id, name: spreadsheetState.name, url: spreadsheetState.url, created: new Date().toISOString(), trashed: false };
      }
      if (!files[id]) files[id] = { id, name: "Mock file", url: `https://drive.google.com/file/d/${id}/view`, created: new Date().toISOString(), trashed: false };
      return makeFile(id);
    },
    createFolder(name) {
      const id = "mock-folder-" + crypto.randomUUID();
      folders[id] = { id, name, files: [] };
      return makeFolder(id);
    },
    getFoldersByName(name) {
      const found = Object.values(folders).filter((f) => f.name === name);
      let i = 0;
      return {
        hasNext: () => i < found.length,
        next: () => makeFolder(found[i++].id),
      };
    },
  };

  function makeFolder(id) {
    const folder = folders[id];
    return {
      getId: () => id,
      getName: () => folder.name,
      getFiles() {
        const list = Object.values(files).filter((f) => f.folderId === id && !f.trashed);
        let i = 0;
        return {
          hasNext: () => i < list.length,
          next: () => {
            const f = list[i++];
            return makeFile(f.id, f.name);
          },
        };
      },
      createFile() {
        return makeFile("mock-file-" + crypto.randomUUID(), "Mock file", { folderId: id });
      },
    };
  }
}

function makeUrlFetch(options) {
  const calls = [];
  return {
    _calls: calls,
    fetch(url, params) {
      calls.push({ url: String(url), params: params || {} });
      const cfg = options.whatsapp || {};
      if (cfg.failWith) {
        return response(Number(cfg.failStatus) || 400, JSON.stringify({ error: { message: cfg.failWith } }));
      }
      let payload = {};
      try {
        payload = params && params.payload ? JSON.parse(params.payload) : {};
      } catch (err) {
        payload = {};
      }
      return response(200, JSON.stringify({ messaging_product: "whatsapp", messages: [{ id: "wamid.mock." + crypto.randomUUID().slice(0, 12) }], _to: payload.to }));
    },
  };

  function response(code, text) {
    return { getResponseCode: () => code, getContentText: () => text };
  }
}

function makeScriptApp() {
  const triggers = [];
  return {
    _triggers: triggers,
    getProjectTriggers: () => triggers.map((t) => ({ getHandlerFunction: () => t })),
    newTrigger(functionName) {
      return {
        timeBased() {
          return {
            everyHours() {
              return { create: () => triggers.push(functionName) };
            },
            everyDays() {
              return { atHour: () => ({ create: () => triggers.push(functionName) }), create: () => triggers.push(functionName) };
            },
            atHour() {
              return { everyDays: () => ({ create: () => triggers.push(functionName) }), create: () => triggers.push(functionName) };
            },
            create: () => triggers.push(functionName),
          };
        },
      };
    },
  };
}

function makeContentService() {
  return {
    MimeType: { JSON: "application/json", TEXT: "text/plain" },
    createTextOutput(text) {
      const output = {
        _text: String(text),
        _mime: "text/plain",
        setMimeType(mime) {
          output._mime = mime;
          return output;
        },
        getContent() {
          return output._text;
        },
        getMimeType() {
          return output._mime;
        },
      };
      return output;
    },
  };
}

export function loadBackendSource() {
  const parts = [];
  for (const file of GS_FILES) {
    const full = path.join(GS_DIR, file);
    if (!fs.existsSync(full)) throw new Error(`Missing backend file: ${full}`);
    parts.push(`\n/* ==== ${file} ==== */\n` + fs.readFileSync(full, "utf8"));
  }
  const exported = EXPORTED.map((name) => `  ${name}: typeof ${name} === "undefined" ? undefined : ${name},`).join("\n");
  return parts.join("\n") + `\n\nreturn {\n${exported}\n};\n`;
}

export function createHarness(options = {}) {
  const state = options.state || emptyState();
  if (options.seedProps && !Object.keys(state.props).length) {
    Object.assign(state.props, options.seedProps);
  }
  const utilities = makeUtilities();
  const properties = makeProperties(state);
  const cache = makeCache();
  const lock = makeLock();
  const spreadsheetApp = makeSpreadsheetApp(state);
  const contentService = makeContentService();
  const drive = makeDrive(state, state.spreadsheet);
  const urlFetch = makeUrlFetch(options);
  const scriptApp = makeScriptApp();
  const logs = [];
  const fakeConsole = {
    log: (...args) => logs.push(["log", args.join(" ")]),
    error: (...args) => logs.push(["error", args.join(" ")]),
    warn: (...args) => logs.push(["warn", args.join(" ")]),
    info: (...args) => logs.push(["info", args.join(" ")]),
  };

  const source = loadBackendSource();
  const factory = new Function(
    "Utilities",
    "PropertiesService",
    "CacheService",
    "LockService",
    "SpreadsheetApp",
    "ContentService",
    "DriveApp",
    "UrlFetchApp",
    "ScriptApp",
    "console",
    source
  );
  const api = factory(utilities, properties, cache, lock, spreadsheetApp, contentService, drive, urlFetch, scriptApp, fakeConsole);

  const harness = {
    api,
    state,
    logs,
    urlCalls: urlFetch._calls,
    triggers: scriptApp._triggers,
    resetLogs() {
      logs.length = 0;
      urlFetch._calls.length = 0;
    },
    post(body) {
      const output = api.doPost({ postData: { contents: JSON.stringify(body) } });
      return JSON.parse(output.getContent());
    },
    get(params = {}) {
      const output = api.doGet({ parameter: params });
      return JSON.parse(output.getContent());
    },
    setProp(key, value) {
      state.props[key] = String(value);
    },
    call(action, body = {}, token) {
      const payload = { action, ...body };
      if (token) payload.sessionToken = token;
      return harness.post(payload);
    },
    save(file) {
      saveState(state, file);
    },
  };
  return harness;
}
