// A signed-in person's account page: how it is reached, what it tells, and who
// is kept from it.
import { accountCopy } from "../../src/features/account/copy";
import { rolesCopy } from "../../src/features/roles/copy";
import { AREAS, copy, expect, test } from "./account";
import { enrolledAdmin } from "./admin";
import { drawnWell, heading, shown, tooSmall } from "./fixtures";
import { join } from "./people";

const { own } = accountCopy;
const link = { name: rolesCopy.account, exact: true };

test("is reached from an area, tells the person theirs, and leads back", async ({
  page,
  mail,
  person,
}) => {
  const email = await join({ person, mail });
  await shown(page, "body > header").getByRole("link", link).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(heading(page)).toHaveText(own.title);
  await expect(page.getByRole("definition")).toContainText([email, AREAS.volunteer.name]);
  await expect(shown(page, "body > header").getByRole("link", link)).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(await tooSmall(shown(page, "body > header > p a"))).toEqual([]);
  await drawnWell(page);
  await person.signOut();
  await person.signedOut();
});

test("tells an Admin of the second step", async ({ page, mail, person }) => {
  await enrolledAdmin(page, { person, mail });
  await page.goto("/account");
  await expect(page.getByRole("term").filter({ hasText: own.secondStep })).toBeVisible();
});

for (const scripts of [true, false]) {
  test.describe(`with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    test("asks someone signed out to sign in, and brings them back", async ({
      page,
      mail,
      person,
    }) => {
      const email = await join({ person, mail });
      await person.signOut();
      await person.signedOut();
      const answer = await page.goto("/account");
      await expect(page).toHaveURL(/\/sign-in\?next=%2Faccount$/);
      expect(await answer!.text()).not.toContain(email);
      await page.getByRole("textbox", { name: copy.email.label, exact: true }).fill(email);
      await page.getByRole("button", { name: copy.signIn.submit }).click();
      await person.enter(await mail.nextCode(email));
      await expect(page).toHaveURL(/\/account$/);
      await expect(page.getByRole("definition").first()).toHaveText(email);
    });
  });
}
