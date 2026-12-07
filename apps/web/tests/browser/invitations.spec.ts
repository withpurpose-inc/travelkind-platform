// Inviting an Admin, and taking the invitation up (docs/02, ADR-03).
import { copy as account, alert, AREAS, button, emailField, expect, test } from "./account";
import { enrolledAdmin } from "./admin";
import { invitationsCopy } from "../../src/features/invitations/copy";
import { rolesCopy } from "../../src/features/roles/copy";
import { grant, join } from "./people";

const { invite, errors, list } = invitationsCopy;
const { setUp } = account.secondStep;

// An Admin signed in, at the page that invites.
async function atTheInvitations(
  visitor: Parameters<typeof enrolledAdmin>[1],
  page: Parameters<typeof enrolledAdmin>[0],
) {
  const admin = await enrolledAdmin(page, visitor);
  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { level: 1, name: invitationsCopy.title })).toBeVisible();
  return admin;
}

async function send(page: Parameters<typeof enrolledAdmin>[0], address: string) {
  await emailField(page).fill(address);
  await button(page, invite.submit).click();
}

const row = (page: Parameters<typeof enrolledAdmin>[0], address: string) =>
  page.getByRole("row").filter({ hasText: address });

test.describe("inviting an Admin", () => {
  test("is emailed, taken up by signing in, and leads to the second step", async ({
    page,
    mail,
    person,
  }) => {
    await atTheInvitations({ person, mail }, page);
    const guest = mail.address();
    await send(page, guest);
    await expect(page.getByRole("status")).toHaveText(invite.sent(guest));
    await expect(row(page, guest)).toContainText(list.statuses.pending);
    const text = await mail.nextText(guest);
    const link = new URL(/https?:\/\/\S+/.exec(text)![0]);
    await person.signOut();
    await person.signedOut();
    // The link opens a page that says what it is for, and leads to signing in.
    await page.goto(link.pathname);
    await expect(
      page.getByRole("heading", { level: 1, name: invitationsCopy.accept.title }),
    ).toBeVisible();
    await page.getByRole("main").getByRole("link", { name: invitationsCopy.accept.next }).click();
    await emailField(page).fill(guest);
    await button(page, account.signIn.submit).click();
    await person.enter(await mail.nextCode(guest));
    await expect(page).toHaveURL(/\/second-step$/);
    await button(page, setUp.start).click();
    await expect(page.getByRole("img", { name: setUp.qrLabel })).toBeVisible();
  });

  test("tells someone signed in already to sign out first", async ({ page, mail, person }) => {
    const email = await join({ person, mail });
    await grant({ person, mail }, email, "host_member");
    await person.signedIn("host_member");
    // The public link to sign in is loaded ahead and sent on to the first area,
    // so only the second tells whether the page's own links are.
    const ahead: string[] = [];
    page.on("request", (request) => {
      if ("next-router-prefetch" in request.headers()) ahead.push(new URL(request.url()).pathname);
    });
    await person.open("/accept-invite");
    const main = page.getByRole("main");
    await expect(
      main.getByRole("link", { name: rolesCopy.open(AREAS.volunteer.title) }),
    ).toBeVisible();
    await expect(main.getByRole("link", { name: invitationsCopy.accept.next })).toBeHidden();
    await page.waitForLoadState("networkidle");
    expect(ahead).not.toContain(AREAS.volunteer.home);
    await main.getByRole("button", { name: account.signedIn.leave }).click();
    await person.signedOut();
  });

  test("is refused for an address invited already, for an Admin, and for no address", async ({
    page,
    mail,
    person,
  }) => {
    const admin = await atTheInvitations({ person, mail }, page);
    const guest = mail.address();
    await send(page, guest);
    await expect(row(page, guest)).toBeVisible();
    await send(page, guest);
    await expect(alert(page)).toHaveText(errors.invited);
    await send(page, admin.email);
    await expect(alert(page)).toHaveText(errors.admin);
    await emailField(page).fill("not an address");
    await page.getByRole("textbox").evaluate((box: HTMLInputElement) => (box.type = "text"));
    await button(page, invite.submit).click();
    await expect(alert(page)).toHaveText(errors.email);
  });

  test("can be taken back, and then opens nothing", async ({ page, mail, person }) => {
    await atTheInvitations({ person, mail }, page);
    const guest = mail.address();
    await send(page, guest);
    await row(page, guest)
      .getByRole("button", { name: list.withdrawing(guest) })
      .click();
    await expect(row(page, guest)).toContainText(list.statuses.withdrawn);
    await expect(row(page, guest).getByRole("button")).toHaveCount(0);
    await person.signOut();
    await person.signedOut();
    await person.askToSignIn(guest);
    await expect(page).toHaveURL(/\/enter-code$/);
    // Only the invitation was ever sent.
    await expect.poll(() => mail.sentTo(guest)).toBe(1);
    await page.waitForTimeout(2000);
    expect(await mail.sentTo(guest)).toBe(1);
  });
});

// The browser tells of an answer that says there is no such page.
test.use({ expected: [/status of 404/] });

test("the Admin users page is no page to anyone who is not an Admin", async ({
  page,
  mail,
  person,
}) => {
  await join({ person, mail });
  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { name: "[Page not found]" })).toBeVisible();
});
