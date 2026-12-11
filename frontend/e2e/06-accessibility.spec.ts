import { expect, test, type Page } from "@playwright/test";

import {
  caseHeader,
  expectAccessible,
  login,
  openCaseDetails,
  openQueue,
  pickToy,
  progressQueue,
  restoreCaseAfterEach,
  selectedToy,
} from "./helpers";

restoreCaseAfterEach("fin-001");

// 1. An axe scan (WCAG 2.1 A + AA) of every screen and dialog.

test("axe: login page", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  await expectAccessible(page, "login");
});

test("axe: Open, with a recall toy and an at-risk toy selected", async ({ page }) => {
  await login(page, "fin-001");
  // Wait until both parts' replacement options are in.
  await expect(
    selectedToy(page)
      .getByRole("group", { name: /printed decal/ })
      .getByRole("radio")
      .first(),
  ).toBeChecked();
  await expect(
    selectedToy(page)
      .getByRole("group", { name: /injection-moulded body/ })
      .getByRole("radio")
      .first(),
  ).toBeChecked();
  await expectAccessible(page, "Open / Tidal Dragon");
  await pickToy(page, "Frost Bear");
  await expectAccessible(page, "Open / Frost Bear");
  // Three flagged suppliers: per-supplier halt and lift controls, and the queue filter.
  await openQueue(page)
    .getByRole("button", { name: /^Show the toys of:/ })
    .click();
  await openQueue(page)
    .getByRole("group", { name: "Show the toys of" })
    .getByRole("checkbox", { name: /^Zenith/ })
    .check();
  await expectAccessible(page, "Open / halted, filtered to Zenith");
});

test("axe: In progress, with its stage tracks", async ({ page }) => {
  await login(page, "fin-001");
  await page.goto("/progress");
  await pickToy(page, "Juniper Camp", progressQueue(page));
  await expect(selectedToy(page).getByRole("region", { name: "Recall Juniper Camp" })).toContainText("Closed");
  await expectAccessible(page, "In progress / Juniper Camp");
});

test("axe: Resolved, Catalogue and a toy's bill of materials", async ({ page }) => {
  await login(page, "fin-001");
  await page.goto("/resolved");
  await expect(page.getByRole("list", { name: "Timeline of Echo Camp" })).toBeVisible();
  await expectAccessible(page, "Resolved, with its activity");
  await page.goto("/catalogue");
  await expect(page.getByText("The 36 toys you sell")).toBeVisible();
  await expectAccessible(page, "Catalogue");
  await page.goto("/catalogue/TOY-0156");
  await expect(page.getByRole("region", { name: "Bill of materials" })).toBeVisible();
  await expectAccessible(page, "Catalogue / Harvest Robot");
});

test("axe: empty state and the flag dialog", async ({ page }) => {
  await login(page, "fin-004");
  await expect(page.getByRole("heading", { name: "Nothing needs your attention" })).toBeVisible();
  await expectAccessible(page, "Open, nothing flagged");
  await page.getByRole("banner").getByRole("button", { name: "Flag a supplier" }).click();
  await page.getByRole("dialog").getByRole("radio").first().check();
  await expectAccessible(page, "flag dialog");
});

// 2. Keyboard only: the flag flow and the case panel, with visible focus.

async function focusRing(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!(el instanceof HTMLElement)) return { outline: false, tag: "" };
    const s = getComputedStyle(el);
    return { outline: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0, tag: el.tagName };
  });
}

test("keyboard: log in, then flag a supplier without the mouse", async ({ page }) => {
  await page.goto("/login");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Username")).toBeFocused();
  await page.keyboard.type("fin-002");
  await page.keyboard.press("Tab");
  await page.keyboard.type("fairtoy");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Nothing needs your attention" })).toBeVisible();

  // Tab from the top of the page to the "Flag a supplier" button; every stop shows a focus ring.
  const opener = page.getByRole("main").getByRole("button", { name: "Flag a supplier" });
  for (let i = 0; i < 15 && !(await opener.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
    expect((await focusRing(page)).outline, "focus is visible").toBe(true);
  }
  await expect(opener).toBeFocused();
  await page.keyboard.press("Enter");

  // The modal <dialog> makes the page inert: Tab never leaves the dialog for the page.
  const dialog = page.getByRole("dialog", { name: "Flag a supplier for child labor" });
  await expect(dialog.getByLabel("1 · Supplier")).toBeFocused();
  let wrapped = false;
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press("Tab");
    const where = await dialog.evaluate((d) => {
      if (d.contains(document.activeElement)) return "dialog";
      return document.activeElement === document.body ? "browser" : "page";
    });
    expect(where, "focus never lands on the page behind the dialog").not.toBe("page");
    if (where === "browser") wrapped = true;
  }
  expect(wrapped, "tabbing cycles through the dialog").toBe(true);

  // Escape closes it and focus goes back to the button that opened it.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  // Now the real thing, keys only: search, pick with the arrow keys / space, fill the reference.
  await page.keyboard.press("Enter");
  await page.keyboard.type("Fortis");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(dialog.getByRole("radio", { name: /Fortis Fabrication/ })).toBeChecked();
  await dialog.getByRole("textbox", { name: "Reference" }).focus();
  await page.keyboard.type("Keyboard check");
  await dialog.getByRole("button", { name: "Flag supplier" }).focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(caseHeader(page)).toContainText("Fortis Fabrication");

  // Leave fin-002 as seeded.
  await openCaseDetails(page);
  await caseHeader(page).getByRole("button", { name: "Withdraw flag" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Withdraw flag" }).click();
  await expect(page.getByRole("heading", { name: "Nothing needs your attention" })).toBeVisible();
});

test("keyboard: work a toy in the case panel", async ({ page }) => {
  await login(page, "fin-001");
  await openQueue(page)
    .getByRole("button", { name: /^Cobalt Digger / })
    .focus();
  await page.keyboard.press("Enter");
  const panel = selectedToy(page);
  await expect(panel.getByRole("heading", { name: "Cobalt Digger" })).toBeVisible();

  const recall = panel.getByRole("button", { name: "Start recall" });
  await recall.focus();
  expect((await focusRing(page)).outline).toBe(true);
  await page.keyboard.press("Enter");
  await expect(panel).toContainText("Recall started");

  // Radios move with the arrow keys; the switch button is reachable by Tab.
  const radios = panel.getByRole("group").first().getByRole("radio");
  await expect(radios.first()).toBeChecked();
  await expect(panel.getByRole("button", { name: "Switch to these sources" })).not.toHaveAttribute("aria-disabled");
  await radios.first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(radios.nth(1)).toBeChecked();
  await panel.getByRole("button", { name: "Switch to these sources" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toContainText("Cobalt Digger: every decision made · moved to In progress");
});

// 3. Status is never colour alone: each state also has words.

test("status is spelled out, not only coloured", async ({ page }) => {
  await login(page, "fin-001");
  await expect(openQueue(page).getByRole("button", { name: /^Tidal Dragon .*Recall$/ })).toBeVisible();
  await expect(
    openQueue(page).getByRole("button", { name: /^Frost Bear .*Check which source made the wheel$/ }),
  ).toBeVisible();
  await expect(caseHeader(page)).toContainText("Flagged for child labor");
  // The case steps say done / current / upcoming to screen readers, not only with colour.
  await expect(caseHeader(page).getByRole("list", { name: "Case steps" })).toContainText("Current:");
  await expect(caseHeader(page).getByRole("list", { name: "Case steps" })).toContainText("Upcoming:");
  await page.goto("/catalogue/TOY-0156");
  await expect(page.getByRole("region", { name: "Bill of materials" })).toContainText("Zenith Industrial · flagged");
});
