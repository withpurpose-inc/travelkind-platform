// The images of a placement go with it: shown in the Host's preview, to the Admin
// who reviews what was sent, and to anyone once it is published (docs/06). The
// stack's file store is not reachable by the browser, so what is checked here is
// what the page asks the browser to load, and how; that the files are really
// there is for the integration tests of the services, against a real store.
import { query } from "../../../../tools/test-database";
import { NARROWEST } from "../../playwright.config";
import { reviewCopy } from "../../src/features/placement-review/copy";
import { placementsCopy } from "../../src/features/placements/copy";
import { button, expect, test } from "./account";
import { enrolledAdmin } from "./admin";
import { sideways, violations } from "./fixtures";
import { add, images, imagesOf, picture, slot } from "./placement-image-steps";
import { ANSWERS, answerAll, hostWithReadyPlacement, shot } from "./placement-steps";
import { decide } from "./placement-review-steps";
import { database } from "./shared-state";

const { review } = reviewCopy;
const { pictures, preview } = placementsCopy;

// The browser cannot name the store, so it tells of each file it was asked for.
// One pattern: Playwright reads an option given as two items as a value and its
// settings.
test.use({ expected: [/net::ERR_NAME_NOT_RESOLVED|status of 404/] });

// What the page asks the browser to load, by the sizes it offers.
const sizesOf = async (page: import("@playwright/test").Page) =>
  page.locator("main img").evaluateAll((all) =>
    all.map((each) => ({
      alt: (each as HTMLImageElement).alt,
      loading: each.getAttribute("loading"),
      widths: (each.getAttribute("srcset") ?? "").split(", ").map((entry) => entry.split(" ")[1]),
    })),
  );

test("go with a placement from the Host's preview to the Admin's review and the public page", async ({
  page,
  mail,
  person,
}, info) => {
  // Two people, two uploads and a review in one journey: longer than one screen's.
  test.slow();
  const { email, at } = await hostWithReadyPlacement(page, { person, mail });
  await page.goto(`${at}/edit`);
  const section = await imagesOf(page);
  await add(slot(section, images.slots.logo), picture(900, 300, "logo.png"), "Made-up logo");
  await expect(slot(section, images.slots.logo).locator("img")).toBeVisible();
  await add(slot(section, images.slots[1]), picture(2000, 1000), "A team at work");
  await expect(slot(section, images.slots[1]).locator("img")).toBeVisible();
  await answerAll(email, { ...ANSWERS, title: "With pictures" });

  // What a volunteer would see, before it is sent.
  await page.goto(`${at}/preview`);
  await expect(page.locator("main img")).toHaveCount(2);
  expect(await sizesOf(page)).toEqual([
    { alt: "Made-up logo", loading: "lazy", widths: ["320w", "800w", "900w"] },
    { alt: "A team at work", loading: "lazy", widths: ["320w", "800w", "1600w"] },
  ]);
  await expect(page.locator("main figcaption")).toHaveText([pictures.logo, pictures.photo]);
  expect(await violations(page)).toEqual([]);
  await shot(page, info, "preview-with-pictures");

  await button(page, preview.submit).click();
  await expect(page).toHaveURL(at);
  await person.signOut();
  await person.signedOut();

  // An Admin reviews what was sent.
  await enrolledAdmin(page, { person, mail });
  const id = at.split("/").at(-1)!;
  await page.goto(`/admin/placements/${id}`);
  await expect(page.locator("main img")).toHaveCount(2);
  expect((await sizesOf(page)).map(({ alt }) => alt)).toEqual(["Made-up logo", "A team at work"]);
  await shot(page, info, "review-with-pictures");
  await decide(page, review.approve).click();
  await expect(page.getByText(review.decisions.approved)).toBeVisible();
  await person.signOut();
  await person.signedOut();

  // Anyone reads it, with the images it was approved with, by their public files.
  const [{ slug }] = await query<{ slug: string }>(
    database(),
    `SELECT slug FROM placement WHERE id = '${id}'`,
  );
  await page.goto(`/placements/${slug}`);
  await expect(page.locator("main img")).toHaveCount(2);
  const sources = await page
    .locator("main img")
    .evaluateAll((all) => all.map((each) => (each as HTMLImageElement).src));
  for (const source of sources) {
    expect(source).toContain("/media/");
    // A public file's address is its own, with nothing signed in it.
    expect(new URL(source).search).toBe("");
  }
  expect((await sizesOf(page)).map(({ alt }) => alt)).toEqual(["Made-up logo", "A team at work"]);
  expect(await violations(page)).toEqual([]);
  await shot(page, info, "public-with-pictures");
  await page.setViewportSize({ width: NARROWEST.width, height: 800 });
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});
