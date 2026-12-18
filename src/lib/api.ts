/**
 * API client for the Google Apps Script Web App.
 *
 * Every request is a JSON POST with an `action`. The session token is held in
 * sessionStorage (cleared when the tab closes) and verified by the backend on
 * every call; the browser is never trusted.
 */

const ENV_URL = import.meta.env.VITE_API_URL as string | undefined;
export const API_BASE = ENV_URL && ENV_URL.trim() ? ENV_URL.trim().replace(/\/$/, "") : import.meta.env.DEV ? "/api" : "";

if (!API_BASE) {
  throw new Error(
    "VITE_API_URL is not configured. Set it to your Apps Script Web App /exec URL before building for production."
  );
}

const TOKEN_KEY = "nwg.session.token";
const USER_KEY = "nwg.session.user";
const UNAUTHORIZED_CODES = new Set(["UNAUTHENTICATED", "SESSION_EXPIRED", "SESSION_REVOKED"]);

export class ApiError extends Error {
  code: string;
  details: Record<string, unknown> | null;
  requestId?: string;

  constructor(code: string, message: string, details: Record<string, unknown> | null = null, requestId?: string) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export function getToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage can be unavailable in private mode */
  }
}

export function getStoredUser<T>(): T | null {
  try {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: unknown | null) {
  try {
    if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    else sessionStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string; details?: Record<string, unknown> | null };
  meta?: { requestId?: string; timestamp?: string; durationMs?: number; [key: string]: unknown };
}

export interface CallOptions {
  public?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function api<T = unknown>(action: string, payload: Record<string, unknown> = {}, options: CallOptions = {}): Promise<T> {
  const token = options.public ? null : getToken();
  if (!options.public && !token) {
    throw new ApiError("UNAUTHENTICATED", "Please sign in to continue.");
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 45000);
  if (options.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  let response: Response;
  try {
    response = await fetch(API_BASE, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, ...payload, ...(token ? { sessionToken: token } : {}) }),
      signal: controller.signal,
      redirect: "follow",
    });
  } catch (err) {
    clearTimeout(timeout);
    if ((err as Error).name === "AbortError") {
      throw new ApiError("TIMEOUT", "The server took too long to respond. Check your connection and try again.");
    }
    throw new ApiError(
      "NETWORK_ERROR",
      "Could not reach the gym server. Check your internet connection, then try again."
    );
  }
  clearTimeout(timeout);

  let text: string;
  try {
    text = await response.text();
  } catch {
    throw new ApiError("NETWORK_ERROR", "The server response could not be read. Please try again.");
  }

  let body: ApiEnvelope<T>;
  try {
    body = JSON.parse(text) as ApiEnvelope<T>;
  } catch {
    throw new ApiError(
      "INVALID_RESPONSE",
      "The server returned an unexpected response. If this persists, check that the Apps Script Web App is deployed with access set to \"Anyone\"."
    );
  }

  if (!body || body.success !== true) {
    const error = body?.error;
    const apiError = new ApiError(
      error?.code || "UNKNOWN_ERROR",
      error?.message || "The request failed. Please try again.",
      error?.details || null,
      body?.meta?.requestId
    );
    if (!options.public && UNAUTHORIZED_CODES.has(apiError.code)) {
      setToken(null);
      setStoredUser(null);
      window.dispatchEvent(new CustomEvent("nwg:session-ended", { detail: apiError }));
    }
    throw apiError;
  }

  return body.data as T;
}

export function requestKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong. Please try again.";
}
