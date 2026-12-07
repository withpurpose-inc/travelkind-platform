// The Volunteer's and the Host's pages as a browser draws them (docs/06).
import { hostCopy, organisationCopy } from "../../src/features/host/copy";
import { volunteerCopy } from "../../src/features/volunteer/copy";
import { expect, test } from "./account";
import { drawnWell, heading, shown, tooSmall } from "./fixtures";
import { completeDetails } from "./host-steps";
import { join } from "./people";

test("the Volunteer's dashboard is drawn well, and leads to the placements", async ({
  page,
  mail,
  person,
}) => {
  await join({ person, mail });
  await expect(heading(page)).toHaveText(volunteerCopy.heading);
  await drawnWell(page);
  expect(await tooSmall(shown(page, "main aside").getByRole("link"))).toEqual([]);
  await shown(page, "main").getByRole("link", { name: volunteerCopy.next.action }).last().click();
  await expect(page).toHaveURL(/\/placements$/);
});

test("the Host's pages are drawn well, from the first visit to signing", async ({
  page,
  mail,
  person,
}) => {
  // Every section is filled in, and each page is checked whole.
  test.setTimeout(120_000);
  await join({ person, mail }, "host_member");
  await expect(heading(page)).toHaveText(hostCopy.heading);
  await drawnWell(page);
  expect(await tooSmall(shown(page, "main aside").getByRole("link"))).toEqual([]);
  await page.goto("/host/organisation");
  await drawnWell(page);
  await completeDetails(page);
  await drawnWell(page);
  for (const address of ["/host", "/host/organisation/review", "/host/organisation/sign"]) {
    await page.goto(address);
    await drawnWell(page);
  }
  await page.goto("/host/organisation/review");
  await expect(page.getByRole("link", { name: organisationCopy.sign })).toBeVisible();
});
