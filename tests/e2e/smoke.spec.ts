import { expect, test, type Page } from "@playwright/test";

/**
 * Local smoke test against the Vite dev server + the Apps Script mock API.
 * Credentials come from the dev seed (scripts/dev-seed.mjs). Never use these in production.
 */
const OWNER = {
  email: process.env.E2E_EMAIL || "owner@newwarriors.gym",
  password: process.env.E2E_PASSWORD || "Warriors#Gym2026",
};

const ROUTES: Array<{ path: string; heading: string }> = [
  { path: "/", heading: "Gym overview" },
  { path: "/members", heading: "Members" },
  { path: "/members/new", heading: "Add member" },
  { path: "/memberships", heading: "Memberships" },
  { path: "/invoices", heading: "Invoices" },
  { path: "/payments", heading: "Payments" },
  { path: "/expenses", heading: "Expenses" },
  { path: "/reports", heading: "Reports" },
  { path: "/whatsapp", heading: "WhatsApp reminders" },
  { path: "/reminder-logs", heading: "Reminder logs" },
  { path: "/plans", heading: "Membership plans" },
  { path: "/admins", heading: "Administrators" },
  { path: "/audit-logs", heading: "Audit logs" },
  { path: "/settings", heading: "Settings" },
];

test("owner signs in and opens every module without runtime errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await signIn(page);
  await expect(page.getByRole("heading", { name: "Gym overview" })).toBeVisible();

  for (const route of ROUTES) {
    await page.goto(route.path);
    await expect(page.getByRole("heading", { name: route.heading })).toBeVisible({ timeout: 15_000 });
    // Every page must render a real state: no blank main region and no error boundary.
    await expect(page.locator("main")).not.toBeEmpty();
    await expect(page.getByText(/something went wrong|unexpected error/i)).toHaveCount(0);
  }

  expect(errors, `Uncaught browser errors:\n${errors.join("\n")}`).toEqual([]);
});

test("unknown authenticated route renders the 404 page", async ({ page }) => {
  await signIn(page);
  await page.goto("/this-page-does-not-exist");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("signed-out visitor is redirected to login", async ({ page }) => {
  await page.goto("/members");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("members page can open the add-member form", async ({ page }) => {
  await signIn(page);
  await page.goto("/members/new");
  await expect(page.getByRole("heading", { name: "Add member" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add member", exact: true }).first()).toBeVisible();
});

test("reports page runs a financial report", async ({ page }) => {
  await signIn(page);
  await page.goto("/reports");
  await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveValue("financial");
  await expect(page.getByRole("button", { name: "Run report" })).toBeVisible();
  await expect(page.getByText("Collections", { exact: false }).first()).toBeVisible();
});

test("creates a member with an initial membership and partial payment", async ({ page }) => {
  await signIn(page);
  await page.goto("/members/new");
  await expect(page.getByRole("heading", { name: "Add member" })).toBeVisible();

  const stamp = `${Date.now()}`.slice(-9);
  const name = `E2E Member ${stamp}`;
  const phone = `9${stamp}`;

  await page.getByPlaceholder("e.g. Karthik Raja").fill(name);
  await page.getByPlaceholder("9876543210").fill(phone);

  // Plans are sorted by name, so Custom is first and would show a duration field.
  // Pick the fixed Monthly plan so the duration is derived from the plan.
  const planSelect = fieldControl(page, "Plan");
  const monthlyValue = await planSelect.locator("option", { hasText: "Monthly" }).first().getAttribute("value");
  await planSelect.selectOption(monthlyValue!);

  await fieldControl(page, "Membership price").fill("1500");
  await fieldControl(page, "Amount paid now").fill("500");

  await page.getByRole("button", { name: "Add member", exact: true }).click();

  await expect(page).toHaveURL(/\/members\/[A-Z]+-\d+/, { timeout: 25_000 });
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText(phone, { exact: false }).first()).toBeVisible();

  // Profile history must show the invoice created by the initial membership.
  await page.getByRole("button", { name: /invoices/i }).first().click();
  await expect(page.getByText("Partial", { exact: false }).first()).toBeVisible({ timeout: 15_000 });
});

/** Resolve a form control from the visible `Field` label (labels are siblings, not `htmlFor`). */
function fieldControl(page: Page, label: string) {
  return page.locator("label", { hasText: label }).locator("..").locator("input, select, textarea").first();
}

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByPlaceholder("you@newwarriors.gym").fill(OWNER.email);
  await page.getByPlaceholder("Your password").fill(OWNER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 20_000 });
}
