import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

import { API_PORT } from "./env";

const API = `http://localhost:${API_PORT}`;

/** Every seeded user has the password "fairtoy" (README). */
export async function login(page: Page, username = "fin-001", password = "fairtoy") {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
}

export const toast = (page: Page) => page.getByRole("status");
export const openQueue = (page: Page) => page.getByRole("region", { name: "Open toys" });
export const progressQueue = (page: Page) => page.getByRole("region", { name: "Toys in progress" });
export const selectedToy = (page: Page) => page.getByRole("region", { name: "Selected toy" });
export const caseHeader = (page: Page) => page.getByRole("region", { name: "Case" });

/** Each flagged supplier's detail (withdraw, halt, lift) is folded away until asked for. */
export async function openCaseDetails(page: Page) {
  const toggle = caseHeader(page).getByRole("button", { name: "Details" });
  if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
}

/** Pick a toy in a queue by name. */
export async function pickToy(page: Page, name: string, queue: Locator = openQueue(page)) {
  await queue.getByRole("button", { name: new RegExp(`^${name} `) }).click();
  await expect(selectedToy(page).getByRole("heading", { name })).toBeVisible();
}

/** Fails on any WCAG 2.1 A/AA or best-practice violation. */
export async function expectAccessible(page: Page, what: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
    .analyze();
  const found = violations.map(
    (v) =>
      `${v.impact} ${v.id}: ${v.help} → ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(" "))
        .join(" | ")}`,
  );
  expect(found, `accessibility problems on ${what}`).toEqual([]);
}

/** Puts the finisher's case back after each test, so no test depends on another. */
export function restoreCaseAfterEach(username = "fin-001") {
  let saved: unknown;
  const headers = async (request: APIRequestContext) => {
    const res = await request.post(`${API}/api/auth/login`, { data: { username, password: "fairtoy" } });
    return { Authorization: `Bearer ${(await res.json()).token}` };
  };
  test.beforeEach(async ({ request }) => {
    const h = await headers(request);
    saved = (await (await request.get(`${API}/api/case`, { headers: h })).json()).state;
  });
  test.afterEach(async ({ page, request }) => {
    // Let the page's last saves land; on a 409, read and retry.
    await page.waitForLoadState("networkidle").catch(() => {});
    const h = await headers(request);
    let status = 0;
    for (let i = 0; i < 5 && status !== 200; i++) {
      const { version } = await (await request.get(`${API}/api/case`, { headers: h })).json();
      const res = await request.put(`${API}/api/case`, { headers: h, data: { base_version: version, state: saved } });
      status = res.status();
    }
    expect(status, "case restored").toBe(200);
  });
}
