import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export function money(value: number | string | null | undefined): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "₹0";
  return currencyFormatter.format(n);
}

export function compactMoney(value: number | string | null | undefined): string {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 10000000) return `₹${(n / 10000000).toFixed(1)}Cr`;
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (Math.abs(n) >= 1000) return `₹${(n / 1000).toFixed(1)}k`;
  return `₹${numberFormatter.format(n)}`;
}

export function number(value: number | string | null | undefined): string {
  const n = Number(value);
  return Number.isFinite(n) ? numberFormatter.format(n) : "0";
}

function parseDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value.length <= 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(value: string | Date | null | undefined, fallback = "—"): string {
  const d = parseDate(value);
  if (!d) return fallback;
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(d);
}

export function formatDateShort(value: string | Date | null | undefined, fallback = "—"): string {
  const d = parseDate(value);
  if (!d) return fallback;
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(d);
}

export function formatDateTime(value: string | Date | null | undefined, fallback = "—"): string {
  const d = parseDate(value);
  if (!d) return fallback;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDaysIso(iso: string, days: number): string {
  const d = parseDate(iso) ?? new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function daysFromToday(value: string | null | undefined): number | null {
  const d = parseDate(value);
  if (!d) return null;
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const diff = Math.round((d.getTime() - today.getTime()) / 86400000);
  return diff;
}

export function initials(name: string | null | undefined): string {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function titleCase(value: string | null | undefined): string {
  return String(value || "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());
}

export function statusTone(status: string | null | undefined): "ok" | "warn" | "danger" | "info" | "neutral" | "volt" {
  const s = String(status || "").toLowerCase();
  if (["active", "paid", "sent", "delivered", "read", "success", "configured"].includes(s)) return "ok";
  if (["partial", "opened", "queued", "expiring", "pending"].includes(s)) return "warn";
  if (["expired", "failed", "cancelled", "disabled", "denied", "unpaid", "deleted"].includes(s)) return "danger";
  if (["inactive", "skipped", "manual"].includes(s)) return "info";
  if (["renewal", "extension", "new"].includes(s)) return "volt";
  return "neutral";
}

export function daysLabel(days: number | null | undefined): string {
  if (days === null || days === undefined || Number.isNaN(days)) return "—";
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return "Today";
  return `${days}d left`;
}

export function truncate(value: string | null | undefined, length = 60): string {
  const s = String(value || "");
  return s.length > length ? `${s.slice(0, length - 1)}…` : s;
}

export function safeParseJson<T = unknown>(value: string | null | undefined): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
