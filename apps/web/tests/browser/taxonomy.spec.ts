// Admin keeping the lists of terms, and a Host choosing from them (docs/03 §4).
import type { Page } from "@playwright/test";
import { query } from "../../../../tools/test-database";
import { formsCopy } from "../../src/features/forms/copy";
import { placementsCopy } from "../../src/features/placements/copy";
import { taxonomyCopy } from "../../src/features/taxonomy/copy";
import { emptySettingsPage, enrolledAdmin } from "./admin";
import { button, expect, test } from "./account";
import { violations } from "./fixtures";
import { activeHost, PLACEMENT_ADDRESS } from "./placement-steps";
import { database, emptied, runAlone } from "./shared-state";

const { admin } = taxonomyCopy;

// Terms are never removed, so the tests' own are taken out past the guard.
runAlone("the lists");
test.afterEach(() => emptied("taxonomy_term", "taxonomy_term_not_removed"));

const rowOf = (page: Page, label: string) =>
  page
    .getByRole("row")
    .filter({ has: page.getByRole("textbox", { name: admin.list.renameLabel(label) }) });

async function add(page: Page, label: string) {
  await page.getByRole("textbox", { name: admin.add.label }).fill(label);
  await page.getByRole("button", { name: admin.add.submit }).click();
  await expect(page.getByRole("status")).toHaveText(admin.add.done(label));
}

test("Admin adds, renames, retires and restores a term", async ({ page, mail, person }, info) => {
  await enrolledAdmin(page, { person, mail });
  await person.open("/admin");
  await page.getByRole("link", { name: admin.link }).first().click();
  await emptySettingsPage(page, admin.title, admin.list.none);

  await add(page, "Public health");
  await expect(rowOf(page, "Public health")).toContainText(admin.list.offered);
  // The same words again, whatever the capitals, are refused.
  await page.getByRole("textbox", { name: admin.add.label }).fill("PUBLIC health");
  await page.getByRole("button", { name: admin.add.submit }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(admin.errors.duplicate);
  await expect(page.getByRole("textbox", { name: admin.add.label })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(await violations(page)).toEqual([]);

  const renamed = page.getByRole("textbox", { name: admin.list.renameLabel("Public health") });
  await renamed.fill("Global health");
  await page
    .getByRole("row")
    .filter({ has: renamed })
    .getByRole("button", { name: admin.list.rename })
    .click();
  await expect(page.getByRole("status")).toHaveText(admin.list.renamed);
  await expect(rowOf(page, "Global health")).toBeVisible();

  await rowOf(page, "Global health")
    .getByRole("button", { name: admin.list.retireLabel("Global health") })
    .click();
  await expect(rowOf(page, "Global health")).toContainText(admin.list.retired);
  await rowOf(page, "Global health")
    .getByRole("button", { name: admin.list.restoreLabel("Global health") })
    .click();
  await expect(rowOf(page, "Global health")).toContainText(admin.list.offered);
  await info.attach("lists", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
});

test("a Host chooses an expertise area Admin offers, and not one that is retired", async ({
  page,
  mail,
  person,
}) => {
  await query(
    database(),
    `INSERT INTO taxonomy_term (kind, key, label) VALUES
       ('expertise', 'teaching', 'Teaching'), ('expertise', 'water', 'Water')`,
  );
  await activeHost(page, { person, mail });
  await person.open("/host");
  await button(page, placementsCopy.create).click();
  await expect(page).toHaveURL(PLACEMENT_ADDRESS);
  const overview = page.getByRole("main").locator("details:visible").first();
  await expect(overview.getByRole("checkbox")).toHaveCount(2);
  await overview.getByRole("checkbox", { name: "Teaching" }).check();
  await overview.getByRole("textbox").first().fill("Records and training");
  await overview.getByRole("button", { name: formsCopy.save }).click();
  await expect(page.getByText("PLC-")).toContainText("Records and training");
  await expect(overview.getByRole("checkbox", { name: "Teaching" })).toBeChecked();
  await expect(overview.getByRole("checkbox", { name: "Water" })).not.toBeChecked();

  // Retired while the Host is away: no longer offered to choose.
  await query(database(), "UPDATE taxonomy_term SET retired = true WHERE key = 'teaching'");
  await page.reload();
  const again = page.getByRole("main").locator("details:visible").first();
  await expect(again.getByRole("checkbox", { name: "Teaching" })).toHaveCount(0);
  await expect(again.getByRole("checkbox", { name: "Water" })).toBeVisible();
});
