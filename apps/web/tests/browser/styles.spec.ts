// Every class the pages use has a style. One that the style sheet's builder never
// made, such as a mistyped size or an underscore it took for a space, shows as
// nothing at all and no other check notices.
import type { Page } from "@playwright/test";
import { expect, test } from "./account";
import { PAGES } from "./fixtures";

// The classes on the page that no style names. A group's name only marks the
// element whose state others follow.
const unstyled = (page: Page) =>
  page.evaluate(() => {
    const named = new Set<string>();
    const gather = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule instanceof CSSStyleRule) {
          for (const [, name] of rule.selectorText.matchAll(/\.((?:\\.|[\w-])+)/g)) named.add(name);
        }
        if ("cssRules" in rule) gather((rule as CSSGroupingRule).cssRules);
      }
    };
    for (const sheet of document.styleSheets) gather(sheet.cssRules);
    const used = [...document.querySelectorAll("[class]")].flatMap((each) => [...each.classList]);
    return [...new Set(used)].filter(
      (name) => !name.startsWith("group/") && !named.has(CSS.escape(name)),
    );
  });

test("a class no style names is told of", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.body.classList.add("text-no-such-size", "group/marker"));
  expect(await unstyled(page)).toEqual(["text-no-such-size"]);
});

for (const { path } of PAGES) {
  test(`${path} uses no class without a style`, async ({ page }) => {
    await page.goto(path);
    expect(await unstyled(page)).toEqual([]);
  });
}

test("the account's later states use no class without a style", async ({ page, mail, person }) => {
  await person.open("/enter-code");
  expect(await unstyled(page)).toEqual([]);
  const email = mail.address();
  await person.askToRegister(email);
  await person.atCodeEntry(email);
  const code = await mail.nextCode(email);
  await person.missCode(code);
  expect(await unstyled(page)).toEqual([]);
  await person.enter(code);
  await person.signedIn();
  expect(await unstyled(page)).toEqual([]);
  await person.open("/sign-in");
  expect(await unstyled(page)).toEqual([]);
});
