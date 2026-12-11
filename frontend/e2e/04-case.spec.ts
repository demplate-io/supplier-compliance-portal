import { expect, test, type Page } from "@playwright/test";

import {
  caseHeader,
  login,
  openCaseDetails,
  openQueue,
  pickToy,
  progressQueue,
  restoreCaseAfterEach,
  selectedToy,
  toast,
} from "./helpers";

// Demo seed: fin-001 has three suppliers flagged and halted; 26 of 36 toys hit, 23 open.
const ALL = "Zenith Industrial, Everstar Fabrication, Primero Components";
restoreCaseAfterEach("fin-001");

const views = (page: Page) => page.getByRole("navigation", { name: "Views" });
/** Resolved sits beside In progress, as a tab of that list. */
async function openResolved(page: Page, name: string) {
  await views(page)
    .getByRole("link", { name: /^In progress/ })
    .click();
  await page
    .getByRole("navigation", { name: "Show" })
    .getByRole("link", { name: /^Resolved/ })
    .click();
  await page
    .getByRole("region", { name: "Resolved" })
    .getByRole("button", { name: new RegExp(`^${name} `) })
    .click();
  await expect(selectedToy(page).getByRole("heading", { name })).toBeVisible();
}

test("full flow: recall a toy, pick new sources, record every stage; it moves to Resolved", async ({ page }) => {
  await login(page, "fin-001");
  await expect(caseHeader(page)).toContainText("$2.30B");
  await expect(caseHeader(page)).toContainText("1 of 26 resolved · 2 in progress");
  for (const name of ALL.split(", ")) await expect(caseHeader(page)).toContainText(`${name} · on hold`);
  await expect(openQueue(page).getByRole("button", { name: /Recall$/ })).toHaveCount(20);
  await expect(openQueue(page).getByRole("button", { name: /Check which source/ })).toHaveCount(2);
  // Each supplier's halt lifts on its own, once the recalls of the toys it reaches are closed.
  await openCaseDetails(page);
  await expect(caseHeader(page).getByRole("button", { name: "Lift halt on Zenith Industrial" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );

  // The top toy by revenue is selected, with the path that explains why it's here: one part
  // only Zenith makes, one only Primero makes.
  const panel = selectedToy(page);
  await expect(panel.getByRole("heading", { name: "Tidal Dragon" })).toBeVisible();
  await expect(panel).toContainText("1 of 23 open");
  await expect(panel).toContainText("2 parts come only from Zenith Industrial and Primero Components");
  await expect(panel).toContainText("injection-moulded body ×8");
  await expect(panel).toContainText("Zenith Industrial · flagged");
  await expect(panel).toContainText("Primero Components · flagged");

  // Decide. Undo works.
  await panel.getByRole("button", { name: "Start recall" }).click();
  await expect(toast(page)).toContainText("Recall started for Tidal Dragon: retailers notified");
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(panel.getByRole("button", { name: "Start recall" })).toBeVisible();
  await panel.getByRole("button", { name: "Start recall" }).click();
  await expect(panel).toContainText("Recall started: retailers notified");

  // Per part, other sources from unflagged suppliers, cheapest first.
  const body = panel.getByRole("group", { name: /injection-moulded body/ });
  await expect(body.getByRole("radio")).toHaveCount(3);
  await expect(body.getByRole("radio").nth(0)).toHaveAccessibleName(/Trident Group .* FAC-0117 .* \$0\.13/);
  await body.getByRole("radio", { name: /Fortis Fabrication/ }).check();
  await expect(
    panel
      .getByRole("group", { name: /printed decal/ })
      .getByRole("radio")
      .first(),
  ).toBeChecked();
  await panel.getByRole("button", { name: "Switch to these sources" }).click();
  await expect(toast(page)).toContainText("Tidal Dragon: every decision made · moved to In progress");
  await expect(openQueue(page).getByRole("button", { name: /^Tidal Dragon / })).toHaveCount(0);
  await expect(caseHeader(page)).toContainText("1 of 26 resolved · 3 in progress");

  // In progress: a track per action, a button per stage.
  await views(page).getByRole("link", { name: "In progress" }).click();
  await pickToy(page, "Tidal Dragon", progressQueue(page));
  const recall = panel.getByRole("region", { name: "Recall Tidal Dragon" });
  await expect(recall).toContainText("Retailers notified");
  await recall.getByRole("button", { name: "Mark stock pulled" }).click();
  await expect(toast(page)).toContainText("Tidal Dragon: stock pulled recorded");
  await recall.getByRole("button", { name: "Close recall" }).click();
  await expect(recall).toContainText("Closed");

  // The decal fails its spec check: the part goes back to Open, that source struck out.
  const decal = panel.getByRole("region", { name: /^New source · printed decal/ });
  await decal.getByRole("button", { name: "Spec failed: choose another source" }).click();
  await expect(toast(page)).toContainText("Tidal Dragon is back in Open");
  await views(page)
    .getByRole("link", { name: /^Queue/ })
    .click();
  await pickToy(page, "Tidal Dragon");
  await expect(panel.getByRole("group", { name: /printed decal/ })).toContainText("spec check failed");
  await panel.getByRole("button", { name: "Switch to this source" }).click();
  await expect(toast(page)).toContainText("Tidal Dragon: every decision made · moved to In progress");

  // Record spec, first order and delivery for both new sources.
  await views(page).getByRole("link", { name: "In progress" }).click();
  await pickToy(page, "Tidal Dragon", progressQueue(page));
  for (const part of ["injection-moulded body", "printed decal"]) {
    const track = panel.getByRole("region", { name: new RegExp(`^New source · ${part}`) });
    for (const stage of ["Spec approved", "First order placed", "Mark delivery received"]) {
      await track.getByRole("button", { name: stage }).click();
    }
  }
  await expect(toast(page)).toContainText("Tidal Dragon resolved · every stage closed");
  await expect(caseHeader(page)).toContainText("2 of 26 resolved");

  // Resolved is the record of what was done, with a timeline, and a toy can be reopened from it.
  await openResolved(page, "Tidal Dragon");
  await expect(selectedToy(page)).toContainText(
    "Recall closed · injection-moulded body → Fortis Fabrication (FAC-0081) (delivered)",
  );
  const timeline = page
    .getByRole("region", { name: "Activity" })
    .getByRole("list", { name: "Timeline of Tidal Dragon" });
  await expect(timeline).toContainText("Recall closed");
  await expect(timeline).toContainText("Delivery received: printed decal");
  await selectedToy(page).getByRole("button", { name: "Reopen" }).click();
  await expect(page).toHaveURL(/\/\?toy=TOY-0259$/);
  await expect(selectedToy(page)).toContainText("1 of 23 open");
});

test("source question answered clean: order from the second source, then mark the orders moved", async ({ page }) => {
  await login(page, "fin-001");
  await pickToy(page, "Frost Bear");
  const panel = selectedToy(page);
  await expect(panel).toContainText("May contain Zenith Industrial parts: one part has two sources");
  await expect(panel).toContainText("Second source: Keyuan Fabrication");
  await expect(panel).toContainText("Which source made the wheel in your current stock?");

  await panel.getByRole("button", { name: /^Keyuan Fabrication .*no recall/ }).click();
  await panel.getByRole("button", { name: "Use Keyuan Fabrication only" }).click();
  await expect(toast(page)).toContainText("Frost Bear: every decision made · moved to In progress");

  await views(page).getByRole("link", { name: "In progress" }).click();
  await pickToy(page, "Frost Bear", progressQueue(page));
  await panel
    .getByRole("region", { name: "Order only from the second source" })
    .getByRole("button", { name: "Mark orders moved" })
    .click();
  await expect(toast(page)).toContainText("Frost Bear resolved · every stage closed");

  await openResolved(page, "Frost Bear");
  await expect(selectedToy(page)).toContainText("Keyuan Fabrication");
  await expect(selectedToy(page)).toContainText("orders moved");
});

test("ask purchasing parks the toy until the answer comes", async ({ page }) => {
  await login(page, "fin-001");
  await pickToy(page, "Harvest Robot");
  await selectedToy(page).getByRole("button", { name: "Send to purchasing" }).click();
  await expect(toast(page)).toContainText("Question sent to purchasing");
  await pickToy(page, "Harvest Robot");
  await expect(selectedToy(page)).toContainText("Waiting for an answer");
});

test("several flags: filter by supplier, close its recalls, lift its halt on its own", async ({ page }) => {
  await login(page, "fin-001");

  // The filter shows the open toys one supplier reaches; a toy two suppliers reach is in both.
  const filter = openQueue(page).getByRole("button", { name: /^Show the toys of:/ });
  const options = openQueue(page).getByRole("group", { name: "Show the toys of" });
  await expect(filter).toHaveAccessibleName(/^Show the toys of:\s*All suppliers\s*23$/);
  await filter.click();
  await expect(options.getByRole("checkbox", { name: /^All suppliers/ })).toBeChecked();
  await expect(options).toContainText(/All suppliers\s*23/);
  await expect(options).toContainText(/Zenith Industrial\s*21/);
  await expect(options).toContainText(/Everstar Fabrication\s*13/);
  await expect(options).toContainText(/Primero Components\s*4/);
  // Several at once, then just one.
  await options.getByRole("checkbox", { name: /^Primero Components/ }).check();
  await options.getByRole("checkbox", { name: /^Everstar Fabrication/ }).check();
  await expect(filter).toHaveAccessibleName(/^Show the toys of:\s*2 suppliers/);
  await options.getByRole("checkbox", { name: /^Everstar Fabrication/ }).uncheck();
  await page.keyboard.press("Escape");
  await expect(filter).toHaveAccessibleName(/^Show the toys of:\s*Primero Components\s*4$/);
  const rows = openQueue(page).getByRole("button", { name: /\$[\d.]+[KMB]? / });
  await expect(rows).toHaveCount(4);
  await expect(selectedToy(page)).toContainText("of 4 open");

  // Primero's halt waits on its own toys only: start each recall, close it, then lift the halt.
  await openCaseDetails(page);
  const liftPrimero = caseHeader(page).getByRole("button", { name: "Lift halt on Primero Components" });
  await expect(liftPrimero).toHaveAccessibleDescription("Once every recall is closed: 4 to go.");
  for (let i = 0; i < 4; i++) {
    await rows.nth(i).click();
    await selectedToy(page).getByRole("button", { name: "Start recall" }).click();
    const recall = selectedToy(page).getByRole("region", { name: /^Recall / });
    await recall.getByRole("button", { name: "Mark stock pulled" }).click();
    await recall.getByRole("button", { name: "Close recall" }).click();
    await expect(recall).toContainText("Closed");
  }
  await expect(liftPrimero).toHaveAccessibleDescription("Every recall is closed.");
  await liftPrimero.click();
  await expect(toast(page)).toContainText("Order halt on Primero Components lifted");
  await expect(caseHeader(page)).toContainText("Halt lifted");
  await expect(caseHeader(page)).toContainText("1 of 3 lifted");

  // Zenith's and Everstar's recalls aren't all closed yet, so their halts stay.
  await openCaseDetails(page);
  await expect(caseHeader(page).getByRole("button", { name: "Lift halt on Zenith Industrial" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await expect(caseHeader(page)).toContainText("Zenith Industrial · on hold");
  await expect(caseHeader(page)).toContainText("Everstar Fabrication · on hold");
  await expect(caseHeader(page)).toContainText("Primero Components · halt lifted");
});
