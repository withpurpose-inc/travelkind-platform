// What every browser test shares: a watch on what the browser objects to, the
// public pages, and the way to the header's links at either width.
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Locator, type Page } from "@playwright/test";
import { unexplained } from "./complaints";

declare global {
  interface Window {
    noteRefusal: (told: string) => void;
  }
}

type Fixtures = {
  // Errors a test causes on purpose.
  expected: RegExp[];
  // Errors in the console or the page, and anything the security policy refused.
  problems: string[];
};

export const test = base.extend<Fixtures>({
  expected: [[], { option: true }],
  // Watches every test, which fails if the browser objected to anything.
  problems: [
    async ({ context, expected }, provide) => {
      const found: string[] = [];
      await context.exposeBinding("noteRefusal", (_, told: string) => found.push(told));
      await context.addInitScript(() =>
        document.addEventListener("securitypolicyviolation", (event) =>
          window.noteRefusal(`refused by ${event.violatedDirective}: ${event.blockedURI}`),
        ),
      );
      context.on("console", (message) => {
        if (message.type() === "error") found.push(message.text());
      });
      context.on("weberror", (told) => found.push(String(told.error())));
      await provide(found);
      expect(unexplained(found, expected)).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const HOME_HEADING = /^Your skills\.\s*A locally defined need\.$/;
export const HOSTS_HEADING = /^Your organisation\.\s*Your priorities\.$/;
export const ACCOUNT_HEADING = /^Start with\s*your purpose\.$/;

export const PAGES = [
  { path: "/", heading: HOME_HEADING, current: [] },
  { path: "/placements", heading: /^Find a placement$/, current: ["Placements"] },
  { path: "/for-hosts", heading: HOSTS_HEADING, current: ["For host organisations"] },
  { path: "/sign-in", heading: ACCOUNT_HEADING, current: ["Sign in↗"] },
  { path: "/sign-up", heading: ACCOUNT_HEADING, current: [] },
  { path: "/second-step", heading: /^Second step$/, current: [] },
  { path: "/contact", heading: /^Contact$/, current: [] },
  { path: "/terms", heading: /^Terms$/, current: [] },
  { path: "/privacy", heading: /^Privacy$/, current: [] },
];

// The accessible names of the first thing a keyboard reaches, and of each logo.
export const SKIP = "Skip to content";
export const BRAND = "TravelKind home";

// The header's and the footer's links in the wireframe's order, as written, and
// where each leads. The arrow after Sign in is decoration, not part of its name.
export const HEADER_LINKS = [
  ["Placements", "/placements"],
  ["How it works", "/#how-it-works"],
  ["About", "/#about"],
  ["For host organisations", "/for-hosts"],
  ["Sign in↗", "/sign-in"],
] as const;
export const FOOTER_LINKS = [
  ["Home", "/"],
  ["Sign in", "/sign-in"],
  ["For host organisations", "/for-hosts"],
  ["Contact", "/contact"],
  ["Terms", "/terms"],
  ["Privacy", "/privacy"],
] as const;

// Below this width the header's links sit in a menu.
export const WIDE = 701;

// Waits until the app's script has taken over every link and button. Before
// that the browser follows a link itself, and a test of what the script does
// would be testing the browser. React marks each element it has taken over.
export const takenOver = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll("a, button")].every((element) =>
          Object.keys(element).some((key) => key.startsWith("__reactProps")),
        ),
      ),
    )
    .toBe(true);

// Opens a page, ready to be used as a reader with scripts on would use it.
export async function visit(page: Page, address: string) {
  await page.goto(address);
  await takenOver(page);
}

// Next.js keeps pages that were left in the document, hidden.
export const shown = (page: Page, selector: string) => page.locator(`${selector}:visible`);

export const heading = (page: Page) => shown(page, "h1");

export const headerLink = (page: Page, name: string) =>
  shown(page, "header nav").getByRole("link", { name, exact: true });

// Brings the header's links into view, as a reader would.
export async function openMenu(page: Page) {
  if ((page.viewportSize()?.width ?? WIDE) >= WIDE) return;
  await shown(page, "header").getByRole("button", { name: "Menu" }).click();
}

export async function followHeaderLink(page: Page, name: string) {
  await openMenu(page);
  await headerLink(page, name).click();
}

export const footerLink = (page: Page, name: string) =>
  shown(page, "footer nav").getByRole("link", { name, exact: true });

// The classes on the page that no style names. A group's name only marks the
// element whose state others follow.
export const unstyled = (page: Page) =>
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

// Pixels by which the page is wider than the screen.
export const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

// The least either side of a control may measure, to be tapped (docs/06).
const TAP = 44;

// Each of the controls that is smaller than that, with its size.
export const tooSmall = (controls: Locator) =>
  controls.evaluateAll(
    (all, least) =>
      all
        .map((control) => ({ name: control.textContent, box: control.getBoundingClientRect() }))
        .filter(({ box }) => Math.min(box.width, box.height) < least - 0.01)
        .map(({ name, box }) => `${name} ${box.width}x${box.height}`),
    TAP,
  );

// What has the keyboard, and whether that can be seen.
export const focused = (page: Page) =>
  page.evaluate(() => {
    const element = document.activeElement!;
    const style = getComputedStyle(element);
    return {
      name: element.getAttribute("aria-label") ?? element.textContent,
      outline: `${style.outlineStyle} ${parseFloat(style.outlineWidth) >= 2}`,
    };
  });

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// Each thing axe finds against WCAG 2.2 AA, with where: what a failure needs to say.
export async function violations(page: Page) {
  // After a form is answered Next.js takes the page's title away for a moment
  // while it renders it again. A title that never comes back still fails here.
  await expect(page).toHaveTitle(/./);
  const { violations: found } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return found.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(", ")}`);
}

// Pixels by which the page is too wide for a small phone whose reader has text
// twice the size. The screen and the text are then put back.
async function sidewaysWithLargeText(page: Page) {
  const was = page.viewportSize()!;
  const textSize = (size: string) =>
    page.evaluate((to) => (document.documentElement.style.fontSize = to), size);
  await page.setViewportSize({ width: 320, height: was.height });
  await textSize("200%");
  const over = await sideways(page);
  await textSize("");
  await page.setViewportSize(was);
  return over;
}

// What a page must be, whatever is on it.
export async function drawnWell(page: Page) {
  await expect(heading(page)).toBeVisible();
  expect(await violations(page)).toEqual([]);
  expect(await unstyled(page)).toEqual([]);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  expect(await sidewaysWithLargeText(page)).toBeLessThanOrEqual(0);
}

// Makes the app's header fail the first time it asks about the screen's width, as
// a fault in the app would. `mark` is the error's message.
export const breakTheHeaderOnce = (page: Page, mark: string) =>
  page.addInitScript((message) => {
    const ask = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      // Remembered for the tab, so that it works again from then on.
      if (sessionStorage.getItem(message)) return ask(query);
      sessionStorage.setItem(message, "thrown");
      throw new Error(message);
    };
  }, mark);

export const logo = (page: Page, part: "header" | "footer") =>
  shown(page, part).getByRole("link", { name: BRAND });
