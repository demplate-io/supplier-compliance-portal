import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test("another finisher's toy can't be opened, even by URL", async ({ page }) => {
  await login(page, "fin-004"); // TOY-0156 belongs to FIN-001 only
  await page.goto("/catalogue/TOY-0156");
  await expect(page.getByText("This toy is not in your catalogue.")).toBeVisible();
  await expect(page.getByText("Harvest Robot")).toHaveCount(0);
});

test("fin-001's flag doesn't show up for another finisher", async ({ page }) => {
  await login(page, "fin-004");
  await expect(page.getByRole("heading", { name: "Nothing needs your attention" })).toBeVisible();
  await expect(page.getByText("Zenith Industrial")).toHaveCount(0);
});

test("a toy two finishers sell shows each one its own price", async ({ page }) => {
  await login(page, "fin-001");
  await page.goto("/catalogue/TOY-0092");
  await expect(page.getByText(/at \$12\.27/)).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await login(page, "fin-004");
  await page.goto("/catalogue/TOY-0092");
  await expect(page.getByText(/at \$12\.36/)).toBeVisible();
});
