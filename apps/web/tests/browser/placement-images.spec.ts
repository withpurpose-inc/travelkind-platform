// A Host adds, replaces and removes the images of a placement, with scripts and
// without (docs/06, "Host"). The stack's file store cannot be reached by the
// browser, so a script's direct upload falls back to the server's, which is what
// is run here; the direct upload is run against a real store by the integration
// tests of the use cases and of the form's script.
import type { Locator, Page } from "@playwright/test";
import { currentForm } from "@travelkind/core";
import { formsCopy } from "../../src/features/forms/copy";
import { placementsCopy } from "../../src/features/placements/copy";
import { alert, expect, test } from "./account";
import { sideways, violations } from "./fixtures";
import { activeHost, shot, startPlacement } from "./placement-steps";

const { images } = placementsCopy;
const { sections } = currentForm("placement");
const at = sections.findIndex(({ key }) => key === "organisation");
const LABEL = sections[at].wording.label;

// A one-pixel PNG, which is enough to be an image.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const file = (name = "team.png", type = "image/png", body: Buffer = PNG) => ({
  name,
  mimeType: type,
  buffer: body,
});

// The section that holds the images, open.
async function imagesOf(page: Page) {
  const section = page.getByRole("main").locator("details", {
    has: page.locator("summary", { hasText: formsCopy.section(at + 1, LABEL) }),
  });
  // Open already: what the app draws beside the questions is.
  await expect(section).toHaveAttribute("open", "");
  return section;
}
const slot = (section: Locator, name: string) =>
  section.locator("section", {
    has: section.page().getByRole("heading", { name, exact: true }),
  });

async function add(place: Locator, upload: ReturnType<typeof file>, alt = "A team at work") {
  // Where there is an image already, replacing it is shut until asked for.
  const shut = place.locator("details:not([open]) > summary");
  if ((await shut.count()) > 0) await shut.click();
  await place.locator('input[type="file"]').setInputFiles(upload);
  await place.getByLabel(images.altText).last().fill(alt);
  await place.getByLabel(images.permission).check();
  await place.locator('button[type="submit"]').last().click();
}

for (const scripts of [true, false]) {
  test.describe(`the images of a placement, with scripts ${scripts ? "on" : "off"}`, () => {
    // The store is on the stack's own network, which the browser is not on: it
    // cannot be sent to, or shown pictures from, by its name there.
    test.use({ javaScriptEnabled: scripts, expected: [/net::ERR_NAME_NOT_RESOLVED/] });

    test("are added, shown, replaced, described again and removed", async ({
      page,
      mail,
      person,
    }, info) => {
      await activeHost(page, { person, mail });
      await startPlacement(page);
      const section = await imagesOf(page);
      const photo = slot(section, images.slots[1]);
      await expect(photo).toContainText(images.empty);
      if (scripts) expect(await violations(page)).toEqual([]);

      await add(photo, file());
      const shown = photo.locator("img");
      await expect(shown).toHaveAttribute("alt", "A team at work");
      await expect(photo.getByText(images.saved)).toBeVisible();
      await expect(photo.locator("summary", { hasText: images.replace })).toBeVisible();
      await shot(page, info, "image-added");
      expect(await sideways(page)).toBeLessThanOrEqual(0);

      // The same words, said again, and a new file in its place.
      await add(photo, file("other.png"), "A different team");
      await expect(shown).toHaveAttribute("alt", "A different team");
      await expect(photo.locator("img")).toHaveCount(1);

      // A replacement that is refused says so where it was asked for, which is
      // shut until then: without a script the page comes back with it open.
      await add(photo, file("fake.png", "image/png", Buffer.from("<b>no</b>")));
      await expect(alert(page).filter({ hasText: images.problems.unsupported_type })).toBeVisible();
      await expect(shown).toHaveAttribute("alt", "A different team");
      // And the form to try again is open, not shut again by the page coming back.
      await expect(photo.locator("details")).toHaveAttribute("open", "");

      // Only what it shows is rewritten.
      await photo.getByLabel(images.altText).first().fill("Said another way");
      await photo.getByRole("button", { name: images.saveText }).click();
      await expect(shown).toHaveAttribute("alt", "Said another way");

      await photo.getByRole("button", { name: images.remove }).click();
      await expect(photo.locator("img")).toHaveCount(0);
      await expect(photo).toContainText(images.empty);
    });

    test("are refused with what is wrong, and what was typed is kept", async ({
      page,
      mail,
      person,
    }) => {
      await activeHost(page, { person, mail });
      await startPlacement(page);
      const section = await imagesOf(page);
      const place = slot(section, images.slots.logo);

      // Not an image, though it says it is one.
      await add(place, file("fake.png", "image/png", Buffer.from("<b>not an image</b>")), "Words");
      await expect(alert(page).filter({ hasText: images.problems.unsupported_type })).toBeVisible();
      await expect(place.getByLabel(images.altText)).toHaveValue("Words");
      await expect(place.locator("img")).toHaveCount(0);

      // A type that is not taken.
      await add(place, file("a.gif", "image/gif"), "Words");
      await expect(alert(page).filter({ hasText: images.problems.unsupported_type })).toBeVisible();

      // No description, and no tick.
      await place.locator('input[type="file"]').setInputFiles(file());
      await place.getByLabel(images.altText).fill("");
      await place.locator('button[type="submit"]').click();
      await expect(alert(page).filter({ hasText: images.problems.altText_missing })).toBeVisible();
      // A form that was sent comes back with no file chosen.
      await place.locator('input[type="file"]').setInputFiles(file());
      await place.getByLabel(images.altText).fill("Fine");
      await place.getByLabel(images.permission).uncheck();
      await place.locator('button[type="submit"]').click();
      await expect(alert(page).filter({ hasText: images.problems.permission })).toBeVisible();
      await expect(place.locator("img")).toHaveCount(0);
    });
  });
}
