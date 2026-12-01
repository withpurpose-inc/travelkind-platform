// Registering, signing in and signing out, as a person does it, with scripts and
// without (docs/02, ADR-03).
import type { Locator } from "@playwright/test";
import {
  alert,
  AREAS,
  button,
  codeField,
  copy,
  emailField,
  expect,
  losesMessagesWithout,
  test,
} from "./account";
import { footerLink, heading, HOME_HEADING } from "./fixtures";

for (const scripts of [true, false]) {
  test.describe(`with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    for (const role of ["volunteer", "host_member"] as const) {
      test(`a ${role} registers, signs out and signs in again`, async ({ mail, person }) => {
        const email = mail.address();
        await person.askToRegister(email, role);
        await person.atCodeEntry(email);
        await person.enter(await mail.nextCode(email));
        await person.signedIn(role);

        await person.signOut();
        await person.signedOut();

        await person.askToSignIn(email);
        await person.atCodeEntry(email);
        await person.enter(await mail.nextCode(email));
        await person.signedIn(role);
      });
    }

    test("what was typed and said is gone once a page is left", async ({ page, mail, person }) => {
      test.skip(!scripts, "without scripts every page is new");
      const { submit } = copy.register.roles.volunteer;
      // Followed inside the app, so that a page left is the one returned to. Each
      // arrival is waited for: until then the page being left is the one shown.
      const follow = async (link: Locator, to: RegExp) => {
        await link.click();
        await expect(page).toHaveURL(to);
      };
      const within = (name: string) =>
        page.getByRole("main").getByRole("link", { name, exact: true });
      await person.open("/sign-up");
      await emailField(page).fill("someone@example.test");
      await follow(within(copy.context.back), /\/$/);
      await expect(heading(page)).toHaveText(HOME_HEADING);
      await follow(footerLink(page, copy.modes.signIn), /\/sign-in$/);
      await follow(within(copy.modes.signUp), /\/sign-up$/);
      // Nothing of one person's is left for the next at this screen.
      await expect(emailField(page)).toHaveValue("");

      const email = mail.address();
      await emailField(page).fill(email);
      await button(page, submit).click();
      await person.atCodeEntry(email);
      await person.missCode(await mail.nextCode(email));
      await follow(within(copy.code.register), /\/sign-up$/);
      await emailField(page).fill(email);
      await button(page, submit).click();
      await person.atCodeEntry(email);
      // Not what was said of the code before.
      await expect(codeField(page)).toHaveValue("");
      await expect(alert(page)).toBeHidden();
    });

    test("a link for hosts opens with their role chosen, in its words", async ({
      page,
      person,
    }) => {
      const { volunteer, host_member: host } = copy.register.roles;
      await person.open("/sign-up?role=host");
      await expect(page.getByRole("radio", { name: host.name })).toBeChecked();
      await expect(button(page, host.submit)).toBeVisible();
      await expect(page.getByText(host.next)).toBeVisible();
      await expect(page.getByText(volunteer.next)).toBeHidden();

      await page.getByRole("radio", { name: volunteer.name }).check();
      await expect(button(page, volunteer.submit)).toBeVisible();
      await expect(button(page, host.submit)).toBeHidden();
      await expect(page.getByText(volunteer.next)).toBeVisible();
    });

    test("a new code can be asked for, and signs in", async ({ page, mail, person }) => {
      losesMessagesWithout(scripts);
      const email = mail.address();
      await person.askToRegister(email, "host_member");
      await mail.nextCode(email);
      await button(page, copy.code.again).click();
      await expect(page.getByRole("status")).toHaveText(copy.code.sentAgain);
      await person.enter(await mail.nextCode(email));
      await person.signedIn("host_member");
    });

    test("signing out ends the session itself", async ({ context, mail, person }) => {
      const email = mail.address();
      await person.askToRegister(email);
      await person.enter(await mail.nextCode(email));
      await person.signedIn();
      const held = await context.cookies();

      await person.signOut();
      await person.signedOut();
      // Its cookies, put back, sign nobody in.
      await context.addCookies(held);
      await person.open("/sign-in");
      await person.signedOut();
    });

    test("someone signed in is told so wherever the account begins", async ({
      page,
      mail,
      person,
    }) => {
      const email = mail.address();
      await person.askToRegister(email);
      await person.enter(await mail.nextCode(email));
      await person.signedIn();
      for (const path of ["/sign-in", "/sign-up", "/sign-up?role=host"]) {
        await person.open(path);
        await expect(page.getByRole("heading", { name: copy.signedIn.title })).toBeVisible();
        await expect(emailField(page)).toBeHidden();
      }
      // From there to their area, or out.
      await page.getByRole("link", { name: `Open ${AREAS.volunteer.title}` }).click();
      await person.signedIn();
      await person.open("/sign-in");
      await page.getByRole("main").getByRole("button", { name: copy.signedIn.leave }).click();
      await person.signedOut();
    });
  });
}
