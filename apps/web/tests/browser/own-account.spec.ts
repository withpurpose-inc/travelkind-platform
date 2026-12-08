// A signed-in person's account page: how it is reached, what it tells, and who
// is kept from it.
import type { Page } from "@playwright/test";
import { authenticatorCode } from "../../../../tools/authenticator";
import { accountCopy } from "../../src/features/account/copy";
import { rolesCopy } from "../../src/features/roles/copy";
import { AREAS, button, callFromOwnAddress, copy, expect, steps, test } from "./account";
import { enrolledAdmin, field, newAdmin, otherThan, start } from "./admin";
import { drawnWell, heading, shown, takenOver, tooSmall, visit } from "./fixtures";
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

test("takes a name, shows it, and lets it be removed", async ({ page, mail, person }) => {
  const email = await join({ person, mail });
  await visit(page, "/account");
  const name = page.getByRole("textbox", { name: own.nameLabel });
  const header = shown(page, "body > header > p");
  await name.fill("  Ada   Obi ");
  await page.getByRole("button", { name: own.saveName }).click();
  await expect(page.getByRole("status")).toHaveText(own.nameSaved);
  await expect(name).toHaveValue("Ada Obi");
  await expect(header).toContainText(`Ada Obi${email}`);
  await page.reload();
  await expect(name).toHaveValue("Ada Obi");
  await takenOver(page);
  await name.fill("");
  await page.getByRole("button", { name: own.saveName }).click();
  await expect(header).not.toContainText("Ada Obi");
});

test("won't write over a name saved in another tab", async ({ page, context, mail, person }) => {
  await join({ person, mail });
  await visit(page, "/account");
  const other = await context.newPage();
  await visit(other, "/account");
  const save = async (on: Page, value: string) => {
    await on.getByRole("textbox", { name: own.nameLabel }).fill(value);
    await on.getByRole("button", { name: own.saveName }).click();
  };
  await save(other, "First Tab");
  await expect(other.getByRole("status")).toHaveText(own.nameSaved);
  await save(page, "Second Tab");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(own.nameErrors.stale);
  await expect(shown(page, "body > header > p")).toContainText("First Tab");
  // Having been told, they may save again.
  await expect(page.getByRole("textbox", { name: own.nameLabel })).toHaveValue("Second Tab");
  await page.getByRole("button", { name: own.saveName }).click();
  await expect(shown(page, "body > header > p")).toContainText("Second Tab");
});

test("moves the account to a new address with the code sent there", async ({
  page,
  mail,
  person,
}) => {
  const old = await join({ person, mail });
  const next = mail.address();
  await visit(page, "/account");
  await page.getByRole("textbox", { name: own.newEmail }).fill(next);
  await page.getByRole("button", { name: own.sendCode }).click();
  await expect(page.getByRole("status")).toHaveText(own.codeSent(next));
  const code = await mail.nextCode(next);
  const box = page.getByRole("textbox", { name: own.codeLabel });
  await box.fill(otherThan(code));
  await page.getByRole("button", { name: own.changeEmail }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(own.emailErrors.code);
  await box.fill(code);
  await page.getByRole("button", { name: own.changeEmail }).click();
  await expect(page.getByRole("status")).toHaveText(own.emailChanged);
  const header = shown(page, "body > header > p");
  await expect(header).toContainText(next);
  await expect(header).not.toContainText(old);
  // Still signed in, as the same person, after the page is asked for afresh.
  await page.reload();
  await expect(page.getByRole("main").getByText(next)).toBeVisible();
});

test("asks an Admin for a name as the second step is set up", async ({ page, mail, person }) => {
  await newAdmin({ person, mail });
  const { uri } = await start(page);
  await page.getByRole("textbox", { name: own.nameOptional }).fill("Grace Admin");
  await field(page, copy.secondStep.setUp.confirmLabel).fill(authenticatorCode(uri));
  await button(page, copy.secondStep.setUp.confirmSubmit).click();
  await person.signedIn("admin");
  await expect(shown(page, "body > header > p")).toContainText("Grace Admin");
});

test("signs other devices out, keeping this one", async ({ page, browser, mail, person }) => {
  const email = await join({ person, mail });
  // Another device, signed in to the same account with a code of its own.
  const other = await browser.newContext();
  await callFromOwnAddress(other);
  const there = await other.newPage();
  const elsewhere = steps(there, true);
  await elsewhere.askToSignIn(email);
  await elsewhere.enter(await mail.nextCode(email));
  await elsewhere.signedIn();
  await visit(page, "/account");
  await page.getByRole("button", { name: own.signOutOthers }).click();
  await expect(page.getByRole("status")).toHaveText(own.othersSignedOut);
  await there.goto("/account");
  await expect(there).toHaveURL(/\/sign-in\?next=%2Faccount$/);
  await page.reload();
  await expect(page.getByRole("main").getByText(own.joined)).toBeVisible();
  await other.close();
});

test("lets an Admin make backup codes, and move to a new authenticator", async ({
  page,
  mail,
  person,
}) => {
  const { uri } = await enrolledAdmin(page, { person, mail });
  await visit(page, "/account");
  const proof = page.getByRole("textbox", { name: own.proofLabel });
  await proof.fill("not-a-code");
  await page.getByRole("button", { name: own.newBackupCodes }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(own.proofErrors.code);
  await proof.fill(authenticatorCode(uri));
  await page.getByRole("button", { name: own.newBackupCodes }).click();
  const codes = page.getByRole("main").locator("form ul > li");
  await expect(codes).not.toHaveCount(0);
  await proof.fill((await codes.first().innerText()).trim());
  await page.getByRole("button", { name: own.newAuthenticator }).click();
  await expect(page).toHaveURL(/\/second-step$/);
  await expect(button(page, copy.secondStep.setUp.start)).toBeVisible();
  await page.goto(AREAS.admin.home);
  await expect(page).toHaveURL(/\/second-step$/);
});
