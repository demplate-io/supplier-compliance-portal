import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test("a signed-out visitor is sent to the login page", async ({ page }) => {
  await page.goto("/catalogue");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("region", { name: "Log in" })).toBeVisible();
});

test("a wrong password is refused with a message", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Username").fill("fin-001");
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert")).toHaveText("Wrong username or password");
  await expect(page).toHaveURL(/\/login$/);
});

test("log in, stay logged in after a reload, log out", async ({ page }) => {
  await login(page, "fin-001");
  const banner = page.getByRole("banner");
  await expect(banner).toContainText("Brightwell Toys");
  await expect(banner).toContainText("FIN-001");

  await page.reload();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/); // the token is gone, not just hidden
});
