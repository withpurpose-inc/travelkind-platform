// Each area says who is signed in, on a phone as on a desktop, and never the
// person before them.
import type { Page } from "@playwright/test";
import { NARROWEST } from "../../playwright.config";
import { rolesCopy } from "../../src/features/roles/copy";
import { AREAS, expect, test } from "./account";
import { enrolledAdmin } from "./admin";
import { headerLink, openMenu, shown, sideways, violations } from "./fixtures";
import { grant, join } from "./people";

const told = (page: Page) => shown(page, "body > header > p");
const line = (email: string, area: string) =>
  `${rolesCopy.signedInAs}${email}· ${area}${rolesCopy.account}`;

test("tells a person their address and the area they are in", async ({ page, mail, person }) => {
  const email = await join({ person, mail });
  await expect(told(page)).toHaveText(line(email, AREAS.volunteer.name));
  await expect(told(page)).toBeInViewport({ ratio: 1 });

  await grant({ person, mail }, email, "host_member");
  await person.signedIn("host_member");
  await expect(told(page)).toHaveText(line(email, AREAS.host_member.name));
  await openMenu(page);
  await headerLink(page, AREAS.volunteer.name).click();
  await person.signedIn("volunteer");
  await expect(told(page)).toHaveText(line(email, AREAS.volunteer.name));
});

test("tells an Admin the same in Admin's area", async ({ page, mail, person }) => {
  const { email } = await enrolledAdmin(page, { person, mail });
  await expect(told(page)).toHaveText(line(email, AREAS.admin.name));
});

test("tells the next person of themselves alone", async ({ page, mail, person }) => {
  const first = await join({ person, mail });
  await person.signOut();
  await person.signedOut();
  const second = await join({ person, mail });
  await expect(told(page)).toHaveText(line(second, AREAS.volunteer.name));
  await expect(page.getByText(first)).toHaveCount(0);
});

test("fits a long address on the narrowest screen", async ({ page, mail, person }) => {
  const email = mail.address(`tk-${"a".repeat(50)}-${Date.now()}@example.test`);
  await person.askToRegister(email);
  await person.enter(await mail.nextCode(email));
  await person.signedIn();
  await page.setViewportSize(NARROWEST);
  await expect(told(page)).toContainText(email);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  expect(await violations(page)).toEqual([]);
});
