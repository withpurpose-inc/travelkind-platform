// What the account pages refuse, and what they say of it, with scripts and
// without. They say the same of an address they know and one they don't.
import { SIGN_IN_CODE, SIGN_IN_RATE_LIMITS } from "@travelkind/core";
import {
  alert,
  button,
  codeField,
  copy,
  emailField,
  expect,
  losesMessagesWithout,
  newAddress,
  test,
} from "./account";

// One more than may be asked for one address from one place in an hour.
const TOO_MANY = SIGN_IN_RATE_LIMITS.codeRequest.fromClient.max + 1;

for (const scripts of [true, false]) {
  test.describe(`with scripts ${scripts ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled: scripts });

    // The browser takes this for an address. The app does not.
    const NOT_AN_ADDRESS = "someone@nowhere";

    test("registration refuses what is no address, and keeps what was chosen", async ({
      page,
      person,
    }) => {
      losesMessagesWithout(scripts);
      await person.askToRegister(NOT_AN_ADDRESS, "host_member");
      await expect(alert(page)).toHaveText(copy.errors.email);
      await expect(page).toHaveURL(/\/sign-up$/);
      await expect(emailField(page)).toHaveValue(NOT_AN_ADDRESS);
      await expect(emailField(page)).toHaveAttribute("aria-invalid", "true");
      await expect(
        page.getByRole("radio", { name: copy.register.roles.host_member.name }),
      ).toBeChecked();
    });

    test("signing in refuses what is no address", async ({ page, person }) => {
      losesMessagesWithout(scripts);
      await person.askToSignIn(NOT_AN_ADDRESS);
      await expect(alert(page)).toHaveText(copy.errors.email);
      await expect(emailField(page)).toHaveValue(NOT_AN_ADDRESS);
    });

    test("a wrong code is refused, and the right one still works", async ({
      page,
      mail,
      person,
    }) => {
      losesMessagesWithout(scripts);
      const email = mail.address();
      await person.askToRegister(email);
      const code = await mail.nextCode(email);
      await person.missCode(code);
      await expect(codeField(page)).toHaveAttribute("aria-invalid", "true");
      await person.enter(code);
      await person.signedIn();
    });

    test("an unknown address is answered like any other, and sent nothing", async ({
      page,
      mail,
      person,
    }) => {
      losesMessagesWithout(scripts);
      const unknown = mail.address();
      await person.askToSignIn(unknown);
      await person.atCodeEntry(unknown);
      await person.enter("0".repeat(SIGN_IN_CODE.digits));
      await expect(alert(page)).toHaveText(copy.errors.code);
      // Mail asked for afterwards has arrived, so this would have too.
      const known = mail.address();
      await person.askToRegister(known);
      await mail.nextCode(known);
      expect(await mail.sentTo(unknown)).toBe(0);
    });

    test("too many requests for codes are refused", async ({ page, mail, person }) => {
      losesMessagesWithout(scripts);
      const email = mail.address(newAddress());
      for (let asked = 1; asked < TOO_MANY; asked++) {
        await person.askToRegister(email);
        await person.atCodeEntry(email);
      }
      await button(page, copy.code.again).click();
      await expect(alert(page)).toHaveText(copy.errors.limited);
      await person.askToRegister(email);
      await expect(alert(page)).toHaveText(copy.errors.limited);
      await expect(page).toHaveURL(/\/sign-up$/);
    });

    test("there is no code to enter before one was asked for", async ({ page, person }) => {
      await person.open("/enter-code");
      await expect(page.getByText(copy.code.none)).toBeVisible();
      await expect(codeField(page)).toBeHidden();
      await page.getByRole("main").getByRole("link", { name: copy.modes.signIn }).click();
      await expect(page).toHaveURL(/\/sign-in$/);
      await person.signedOut();
    });
  });
}
