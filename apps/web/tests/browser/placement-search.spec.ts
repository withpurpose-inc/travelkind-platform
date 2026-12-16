// Anyone searches the approved placements, with or without scripts (docs/06,
// "Find a placement").
import type { Page } from "@playwright/test";
import { CRITERIA_TEXT_MAX } from "../../../../packages/core/src";
import { NARROWEST } from "../../playwright.config";
import { searchCopy } from "../../src/features/placement-search/copy";
import { placementsCopy } from "../../src/features/placements/copy";
import { expect, test } from "./account";
import { drawnWell, sideways, violations } from "./fixtures";
import { published } from "./placement-published-steps";
import { shot } from "./placement-steps";

const { filters, results, none } = searchCopy;
const { card } = placementsCopy;

// Follows a link back to the plain search, where the box says what is now
// searched for: nothing.
async function backToPlain(page: Page, link: string) {
  await page.getByRole("link", { name: link }).click();
  await expect(page).toHaveURL(/\/placements$/);
  await expect(page.getByRole("textbox", { name: filters.q.label })).toHaveValue("");
}

for (const scripts of [true, false]) {
  test.describe(`the placement search, with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("finds a published placement by its words, and says when none match", async ({
      page,
      mail,
      person,
    }, info) => {
      const { title, slug } = await published(page, { person, mail });
      await page.goto("/placements");
      await expect(page.getByRole("heading", { level: 1, name: searchCopy.title })).toBeVisible();
      await shot(page, info, "search");

      // The words are the placement's own, found by the one word that is its own.
      const word = title.split(" ").at(-1)!;
      await page.getByRole("textbox", { name: filters.q.label }).fill(word);
      await page.getByRole("button", { name: filters.submit }).click();
      await expect(page).toHaveURL(/\?q=/);
      await expect(page.getByRole("status")).toHaveText(results.count(1));
      const found = page.getByRole("main").getByRole("listitem").filter({ hasText: title });
      await expect(found.getByRole("heading", { level: 2, name: title })).toBeVisible();
      await expect(found).toContainText("Made-up Trust");
      await shot(page, info, "search-found");
      if (scripts) expect(await violations(page)).toEqual([]);

      // What was asked is kept in the box, and is taken off from its chip.
      await expect(page.getByRole("textbox", { name: filters.q.label })).toHaveValue(word);
      await backToPlain(page, filters.remove(`“${word}”`));

      await page.getByRole("textbox", { name: filters.q.label }).fill("zzzznothing");
      await page.getByRole("button", { name: filters.submit }).click();
      await expect(page.getByRole("status")).toHaveText(results.count(0));
      await expect(page.getByText(none.title)).toBeVisible();
      await shot(page, info, "search-none");
      if (scripts) expect(await violations(page)).toEqual([]);
      await backToPlain(page, filters.clear);

      // A filter that excludes it, and one that keeps it.
      await page.getByRole("textbox", { name: filters.q.label }).fill(word);
      await page.getByRole("combobox", { name: filters.mode.label }).selectOption("remote");
      await page.getByRole("button", { name: filters.submit }).click();
      await expect(page.getByRole("status")).toHaveText(results.count(0));
      await page.getByRole("combobox", { name: filters.mode.label }).selectOption("in_person");
      await page.getByRole("button", { name: filters.submit }).click();
      await expect(page.getByRole("status")).toHaveText(results.count(1));

      // Its card leads to its page.
      await page.getByRole("link", { name: `${card.view}: ${title}` }).click();
      await expect(page).toHaveURL(new RegExp(`/placements/${slug}$`));
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    });
  });
}

test("ignores what makes no sense, and fits the narrowest screen", async ({
  page,
  mail,
  person,
}, info) => {
  await published(page, { person, mail });
  await page.setViewportSize({ width: NARROWEST.width, height: 800 });
  await page.goto(`/placements?q=${"x".repeat(500)}&mode=teleport&page=-4&expertise=nope`);
  await expect(page.getByRole("heading", { level: 1, name: searchCopy.title })).toBeVisible();
  // Cut to what a box holds, and no choice the form does not offer is read.
  await expect(page.getByRole("textbox", { name: filters.q.label })).toHaveValue(
    "x".repeat(CRITERIA_TEXT_MAX),
  );
  await expect(page.getByRole("combobox", { name: filters.mode.label })).toHaveValue("");
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, info, "search-narrow");
});

// A card is as long as what a Host wrote, so it is what holds the page open: the
// page is as well drawn as any other with one on it, at large text too.
test("is drawn well with a placement on it", async ({ page, mail, person }) => {
  const { title } = await published(page, { person, mail });
  await page.goto("/placements");
  await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
  await drawnWell(page);
});
