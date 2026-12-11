import { expect, test } from "@playwright/test";

import { login, selectedToy } from "./helpers";

test("catalogue: toy → part → supplier → factory, with the flagged source marked", async ({ page }) => {
  await login(page, "fin-001");
  await page.getByRole("navigation", { name: "Views" }).getByRole("link", { name: "Toys catalogue" }).click();
  await expect(page.getByText("The 36 toys you sell")).toBeVisible();

  await page.getByRole("region", { name: "Toys" }).getByRole("link", { name: "Harvest Robot", exact: true }).click();
  await expect(page).toHaveURL(/\/catalogue\/TOY-0156$/);
  await expect(page.getByRole("heading", { name: "Harvest Robot" })).toBeVisible();

  // The wheel is dual-sourced: one source is the flagged supplier, the other is clean.
  const bom = page.getByRole("region", { name: "Bill of materials" });
  const wheel = bom.getByRole("row").filter({ hasText: "PRT-0168" });
  await expect(wheel).toContainText("2 sources");
  await expect(wheel).toContainText("Zenith Industrial · flagged");
  await expect(wheel).toContainText("FAC-0064");
  await expect(wheel).toContainText("Keyuan Fabrication");
  await expect(wheel).toContainText("FAC-0022");

  // A clean source can be flagged from here: the dialog opens with it picked.
  await wheel.getByRole("button", { name: "Flag Keyuan Fabrication" }).click();
  const dialog = page.getByRole("dialog", { name: "Flag a supplier for child labor" });
  await expect(dialog.getByRole("radio", { name: /Keyuan Fabrication/ })).toBeChecked();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByText(/^1 flagged part: \d+ pieces? per toy, [\d,]+ a year$/)).toBeVisible();

  // The toy is part of the open case: one click to its decision.
  await expect(page.getByText("This toy is open.")).toBeVisible();
  await page.getByRole("button", { name: "Go to this toy" }).click();
  await expect(page).toHaveURL(/\/\?toy=TOY-0156$/);
  await expect(selectedToy(page).getByRole("heading", { name: "Harvest Robot" })).toBeVisible();
});

test("catalogue list: each toy's status in words, how many are hit, filter by status", async ({ page }) => {
  await login(page, "fin-001");
  await page.goto("/catalogue");
  await expect(page.getByText("26 of 36 toys use a flagged supplier")).toBeVisible();
  const show = page.getByRole("button", { name: /^Show:/ });
  const statuses = page.getByRole("group", { name: "Show" });
  await expect(show).toHaveAccessibleName(/^Show:\s*All toys\s*36$/);
  await show.click();
  await expect(statuses).toContainText(/Affected\s*24/);
  await expect(statuses).toContainText(/At risk\s*2/);
  await page.keyboard.press("Escape");
  await expect(statuses).toBeHidden();

  const toys = page.getByRole("region", { name: "Toys" });
  const row = (name: string) => toys.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });
  await expect(row("Tidal Dragon")).toContainText("Affected");
  await expect(row("Tidal Dragon")).toContainText("2 of 29");
  // How many pieces those parts are: injection-moulded body ×8 + printed decal ×6.
  await expect(row("Tidal Dragon")).toContainText("14 pieces / toy");
  await expect(row("Harvest Robot")).toContainText("At risk");
  await expect(row("Harvest Robot")).toContainText("1 of 21");
  await expect(row("Frost Bear")).toContainText("At risk");
  await expect(row("Frost Bear")).toContainText("1 of 25");
  await expect(row("Cobalt Doll")).toContainText("Clear");
  await expect(row("Cobalt Doll")).toContainText("0 of 27");

  // Where each hit toy is in the case, with the same next step as the queues; clear toys have none.
  await expect(row("Tidal Dragon")).toContainText(/Open:\s*Recall/);
  await expect(row("Willow Pony")).toContainText(/Open:\s*Replace 3 part sources/);
  await expect(row("Harvest Robot")).toContainText("Check which source made the wheel");
  await expect(row("Juniper Camp")).toContainText(/In progress:\s*Next: delivery received/);
  await expect(row("Echo Camp")).toContainText(/Resolved:\s*Every stage closed/);
  await expect(row("Cobalt Doll").getByRole("link")).toHaveCount(1);

  // One or more statuses, kept in the URL.
  await show.click();
  await statuses.getByRole("checkbox", { name: /^At risk/ }).click();
  await expect(statuses.getByRole("checkbox", { name: /^At risk/ })).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/catalogue\?status=at_risk$/);
  await expect(toys.getByRole("link", { name: /^[^:]+$/ })).toHaveText(["Harvest Robot", "Frost Bear"]);

  // The filter is kept when you open a toy and come back.
  await toys.getByRole("link", { name: "Frost Bear", exact: true }).click();
  await page.goBack();
  await expect(show).toHaveAccessibleName(/^Show:\s*At risk\s*2$/);
  await show.click();
  await statuses.getByRole("checkbox", { name: /^Clear/ }).click();
  await expect(statuses.getByRole("checkbox", { name: /^Clear/ })).toBeChecked();
  await expect(page).toHaveURL(/\/catalogue\?status=at_risk&status=clear$/);
  await expect(show).toHaveAccessibleName(/^Show:\s*2 statuses\s*12$/);
  await statuses.getByRole("checkbox", { name: /^At risk/ }).click();
  await expect(statuses.getByRole("checkbox", { name: /^At risk/ })).not.toBeChecked();
  await page.keyboard.press("Escape");
  await expect(toys.getByRole("link")).toHaveCount(10);
  await expect(row("Cobalt Doll")).toBeVisible();

  // The next step opens the toy in its queue.
  await show.click();
  await statuses.getByRole("checkbox", { name: /^All toys/ }).click();
  await expect(statuses.getByRole("checkbox", { name: /^All toys/ })).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/catalogue$/);
  await row("Tidal Dragon")
    .getByRole("link", { name: /^Open.*Recall.*Tidal Dragon$/ })
    .click();
  await expect(page).toHaveURL(/\/\?toy=TOY-0259$/);
  await expect(
    page.getByRole("region", { name: "Selected toy" }).getByRole("heading", { name: "Tidal Dragon" }),
  ).toBeVisible();
});
