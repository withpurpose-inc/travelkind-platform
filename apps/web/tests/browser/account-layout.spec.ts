// The account pages' later states on narrow screens and with large text, their
// controls' sizes, and a keyboard's way through registering (docs/06).
import type { Page } from "@playwright/test";
import { DESKTOP, NARROWEST, PHONE } from "../../playwright.config";
import { codeField, copy, emailField, expect, newAddress, test } from "./account";
import { newAdmin, start } from "./admin";
import { focused, sideways, tooSmall } from "./fixtures";

// An address as long as one part of it may be, which has nowhere to break.
const LONG = () => `${"a".repeat(40)}${newAddress()}`;

async function fits(page: Page) {
  await page.setViewportSize(NARROWEST);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ ...NARROWEST, width: 320 });
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
}

// What is tapped or typed into in the page's own part.
const controls = (page: Page) =>
  page.locator(
    'main :is(a, button, summary, input:not([type="radio"], [type="hidden"]), label:has(input[type="radio"])):visible',
  );

async function sized(page: Page, count: number) {
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    await expect(controls(page)).toHaveCount(count);
    expect(await tooSmall(controls(page))).toEqual([]);
  }
}

test("the account's heading is as large as the wireframe's", async ({ page, person }) => {
  await person.open("/sign-up");
  const heading = page.getByRole("heading", { level: 1 });
  await page.setViewportSize(PHONE);
  await expect(heading).toHaveCSS("font-size", "38px");
  await page.setViewportSize(DESKTOP);
  await expect(heading).toHaveCSS("font-size", "51.2px");
});

test("the forms' controls are large enough to tap", async ({ page, person }) => {
  await person.open("/sign-up");
  // Back, the two forms, two roles, the address and the button.
  await sized(page, 7);
  await person.open("/sign-in");
  await sized(page, 5);
});

test("the later states fit narrow screens, with controls large enough", async ({
  page,
  mail,
  person,
}) => {
  const email = mail.address(LONG());
  await person.askToRegister(email);
  await person.atCodeEntry(email);
  await expect(codeField(page)).toHaveCSS("text-align", "center");
  await fits(page);
  // Back, the code, its button, another code and registering.
  await sized(page, 5);
  await person.enter(await mail.nextCode(email));
  await person.signedIn();
  await fits(page);
});

test("someone signed in who is not sent on is offered what there is, large enough", async ({
  page,
  mail,
  person,
}) => {
  await newAdmin({ person, mail });
  // Signed in before leaving, or the sign-in is cut short.
  await expect(page).toHaveURL(/\/second-step$/);
  await person.open("/sign-in");
  await expect(page.getByRole("link", { name: copy.signedIn.setUpLink })).toBeVisible();
  await fits(page);
  // Back, setting up and the way out.
  await sized(page, 3);
});

test("setting up the second step fits narrow screens, with controls large enough", async ({
  page,
  mail,
  person,
}, testInfo) => {
  await newAdmin({ person, mail });
  await start(page);
  await fits(page);
  // The code to scan stays square where large text leaves it too little room.
  await page.setViewportSize(NARROWEST);
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  const code = await page.getByRole("img", { name: copy.secondStep.setUp.qrLabel }).boundingBox();
  expect(Math.abs(code!.width - code!.height)).toBeLessThan(1);
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  // Back, the way to open the app, the key's part and its copy, downloading and
  // copying the codes, the name an Admin without one is asked, the code and its
  // button.
  await sized(page, 9);
  // The mark of the part that opens stands beside its words, however they wrap.
  await page.setViewportSize(PHONE);
  const summary = page.locator("summary");
  const words = await summary.getByText(copy.secondStep.setUp.typeInstead).boundingBox();
  const mark = await summary.locator('[aria-hidden="true"]').boundingBox();
  expect(mark!.y).toBeLessThan(words!.y + words!.height);
  for (const [name, size] of Object.entries({ phone: PHONE, desktop: DESKTOP })) {
    await page.setViewportSize(size);
    await testInfo.attach(`second-step-${name}`, {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });
  }
});

test("the stages of signing in stand side by side over the form", async ({ page, person }) => {
  await person.open("/sign-in");
  await page.setViewportSize(DESKTOP);
  const stages = page.getByRole("main").locator("ol > li");
  await expect(stages).toHaveCount(2);
  const [first, second] = await Promise.all(
    [stages.nth(0), stages.nth(1)].map((l) => l.boundingBox()),
  );
  expect(second!.y).toBe(first!.y);
  expect(second!.x).toBeGreaterThan(first!.x + first!.width);
});

test("a keyboard alone registers, seeing where it is", async ({ page, mail, person }) => {
  const email = mail.address();
  const { roles, roleLegend } = copy.register;
  await person.open("/sign-up");
  await expect(page.getByRole("group", { name: roleLegend })).toBeVisible();
  const outlined = async () => expect((await focused(page)).outline).toBe("solid true");
  await page.getByRole("radio", { name: roles.volunteer.name }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: roles.host_member.name })).toBeChecked();
  await outlined();
  await page.keyboard.press("Tab");
  await expect(emailField(page)).toBeFocused();
  await outlined();
  await page.keyboard.type(email);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: roles.host_member.submit })).toBeFocused();
  await outlined();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await person.atCodeEntry(email);
});
