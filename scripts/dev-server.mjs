/**
 * Local development API server.
 *
 * Runs the real Apps Script backend (apps-script/*.gs) on top of the local mock
 * Google services so the frontend can be developed and tested offline. Vite
 * proxies /api here. Production never uses this file.
 */

import http from "node:http";
import fs from "node:fs";
import { loadState, saveState, createHarness } from "./mock.mjs";
import { DEFAULT_STATE_FILE, seedState } from "./dev-seed.mjs";

const PORT = Number(process.env.NWG_DEV_API_PORT || 8787);
const STATE_FILE = process.env.NWG_DEV_STATE || DEFAULT_STATE_FILE;

if (!fs.existsSync(STATE_FILE)) {
  const seeded = seedState(STATE_FILE);
  console.log(`[dev-api] seeded ${seeded.file}`);
}

const state = loadState(STATE_FILE);
const harness = createHarness({ state });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 9 * 1024 * 1024) {
        reject(new Error("Request too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(raw));
    req.on("error", reject);
  });
}

function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "OPTIONS") {
      send(res, 204, {});
      return;
    }
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

    if (req.method === "GET") {
      const action = url.searchParams.get("action") || "health";
      if (action === "authStatus") {
        send(res, 200, harness.get({ action: "authStatus" }));
        return;
      }
      send(res, 200, harness.get());
      return;
    }

    if (req.method !== "POST") {
      send(res, 405, { success: false, error: { code: "METHOD_NOT_ALLOWED", message: "Use POST." } });
      return;
    }

    const raw = await readBody(req);
    let body;
    try {
      body = JSON.parse(raw || "{}");
    } catch {
      send(res, 400, {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Request body must be valid JSON." },
        meta: { timestamp: new Date().toISOString() },
      });
      return;
    }

    const result = harness.post(body);
    saveState(harness.state, STATE_FILE);
    const debug = harness.logs.filter((entry) => entry[0] === "error");
    if (debug.length) {
      console.error("[dev-api]", debug.map((entry) => entry[1]).join("\n"));
      harness.resetLogs();
    }
    send(res, 200, result);
  } catch (err) {
    console.error("[dev-api] unhandled", err);
    send(res, 500, {
      success: false,
      error: { code: "INTERNAL_ERROR", message: err instanceof Error ? err.message : String(err) },
      meta: { timestamp: new Date().toISOString() },
    });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[dev-api] New Warriors Gym API on http://127.0.0.1:${PORT}`);
  console.log(`[dev-api] state: ${STATE_FILE}`);
  console.log(`[dev-api] sign in: owner@newwarriors.gym / Warriors#Gym2026 (development only)`);
});
