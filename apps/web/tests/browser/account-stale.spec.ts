// A form left open while a release moved its action (docs/02, ADR-09). With
// scripts the page asks to be loaded again. Without them Next.js's own line is
// all there is.
import { button, copy, emailField, expect, test } from "./account";
import { violations } from "./fixtures";

// The name an action no longer has.
const gone = (name: string) => `${name.slice(0, -8)}${name.endsWith("0") ? "1" : "0"}0000000`;

test.describe("with scripts on", () => {
  // The browser tells of the refused request, and of the failure it led to.
  test.use({ expected: [/status of 4\d\d|Server Action .* was not found/] });

  test("a form whose action moved asks to be loaded again, and then works", async ({
    page,
    mail,
    person,
  }) => {
    const email = mail.address();
    await person.open("/sign-up");
    await page.route("**/sign-up", (route) => {
      const headers = route.request().headers();
      const name = headers["next-action"];
      return route.continue(name ? { headers: { ...headers, "next-action": gone(name) } } : {});
    });
    await emailField(page).fill(email);
    await button(page, copy.register.roles.volunteer.submit).click();
    await expect(page.getByRole("heading", { name: copy.stale.title })).toBeVisible();
    expect(await violations(page)).toEqual([]);
    expect(await mail.sentTo(email)).toBe(0);

    await page.unroute("**/sign-up");
    await button(page, copy.stale.reload).click();
    await expect(emailField(page)).toBeVisible();
    await person.askToRegister(email);
    await person.atCodeEntry(email);
  });
});

test.describe("with scripts off", () => {
  test.use({ javaScriptEnabled: false, expected: [/status of 4\d\d/] });

  test("a form whose action moved is answered in one plain line", async ({ page, person }) => {
    await person.open("/sign-in");
    // The form names its action in a hidden field.
    const named = page.locator('main form input[type="hidden"][value*="\\"id\\""]');
    const held = await named.inputValue();
    const { id } = JSON.parse(held) as { id: string };
    await named.evaluate(
      (input: HTMLInputElement, value) => (input.value = value),
      held.replace(id, gone(id)),
    );
    await emailField(page).fill("someone@example.test");
    await button(page, copy.signIn.submit).click();
    await expect(page.locator("body")).toHaveText("Server Action unavailable.");
  });
});
