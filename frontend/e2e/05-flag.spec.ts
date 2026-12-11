import { expect, test } from "@playwright/test";

import { caseHeader, login, openCaseDetails, openQueue, restoreCaseAfterEach, toast } from "./helpers";

// This flow changes the database (it withdraws and re-flags Primero Components for fin-001), so it
// runs after the read-only flows and leaves the flag in place, as the demo seed had it.
restoreCaseAfterEach("fin-001");

test("flag a supplier: preview the impact, flag it, see every affected toy", async ({ page }) => {
  await login(page, "fin-001");
  await openCaseDetails(page);
  await caseHeader(page).getByRole("button", { name: "Withdraw flag on Primero Components" }).click();
  // It asks first: a stray click can't drop a flag.
  const confirm = page.getByRole("dialog", { name: "Withdraw the flag on Primero Components?" });
  await confirm.getByRole("button", { name: "Withdraw flag" }).click();
  await expect(toast(page)).toContainText("Flag on Primero Components withdrawn");
  await expect(caseHeader(page)).not.toContainText("Primero Components");
  // Every toy Primero reaches is also reached by Zenith or Everstar, so the queue stays at 23.
  await expect(openQueue(page).getByRole("button", { name: /\$[\d.]+[KMB]? / })).toHaveCount(23);

  await page.getByRole("banner").getByRole("button", { name: "Flag a supplier" }).click();
  const dialog = page.getByRole("dialog", { name: "Flag a supplier for child labor" });
  const flagButton = dialog.getByRole("button", { name: "Flag supplier" });
  await expect(flagButton).toHaveAttribute("aria-disabled", "true");
  await expect(flagButton).toHaveAccessibleDescription("Pick the supplier first.");

  await dialog.getByLabel("1 · Supplier").fill("Primero");
  await dialog.getByRole("radio", { name: /Primero Components/ }).check();
  await expect(dialog).toContainText("Affects 5 of your toys · 2 parts");
  await expect(dialog).toContainText("$502.0M / year of revenue is exposed");
  await expect(flagButton).toHaveAccessibleDescription("Add a reference for the evidence.");

  await dialog.getByLabel("2 · Evidence").selectOption("Inspection");
  await dialog.getByRole("textbox", { name: "Reference" }).fill("Site visit 9 Dec 2026");
  await expect(
    dialog.getByRole("checkbox", { name: "Halt all open orders with Primero Components now" }),
  ).toBeChecked();
  await flagButton.click();

  await expect(dialog).toBeHidden();
  await expect(toast(page)).toContainText("Primero Components flagged · orders halted");
  await expect(caseHeader(page)).toContainText("Inspection: Site visit 9 Dec 2026");
  await expect(caseHeader(page)).toContainText("$2.30B");
  // Its own halt is set again; the other two were never lifted.
  await expect(caseHeader(page)).toContainText("Primero Components · on hold");
  await expect(caseHeader(page)).toContainText("Zenith Industrial · on hold");
  await expect(openQueue(page).getByRole("button", { name: /\$[\d.]+[KMB]? / })).toHaveCount(23);
});

test("flagging the same supplier twice is blocked", async ({ page }) => {
  await login(page, "fin-001");
  await page.getByRole("banner").getByRole("button", { name: "Flag a supplier" }).click();
  const dialog = page.getByRole("dialog", { name: "Flag a supplier for child labor" });
  await dialog.getByLabel("1 · Supplier").fill("SUP-014");
  await dialog.getByRole("radio", { name: /Zenith Industrial/ }).check();
  await expect(dialog).toContainText("already flagged");
  await expect(dialog.getByRole("button", { name: "Flag supplier" })).toHaveAccessibleDescription(
    "Zenith Industrial is already flagged.",
  );
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
});
