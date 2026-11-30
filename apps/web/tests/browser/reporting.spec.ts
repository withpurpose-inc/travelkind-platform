// The security policy against the app's own pages, and a browser error reaching
// the reporting service the policy then names (docs/02, ADR-11 and §4).
import type { Page } from "@playwright/test";
import { errorIngest } from "../../../../tools/error-ingest";
import {
  breakTheHeaderOnce,
  expect,
  followHeaderLink,
  footerLink,
  FOOTER_LINKS,
  HEADER_LINKS,
  heading,
  PAGES,
  shown,
  takenOver,
  test,
} from "./fixtures";

// The header's links to sections of the home page, with each one's address.
const SECTIONS = HEADER_LINKS.filter(([, address]) => address.includes("#"));

// Every page loaded afresh, then reached again from inside the app. Each page
// is waited for: the one being left stays in the document, and its links with it.
async function visitEverything(page: Page) {
  for (const { path } of PAGES) {
    const answer = await page.goto(path);
    expect(answer?.headers()["content-security-policy"]).toContain("default-src 'self';");
    await expect(heading(page)).toBeVisible();
  }
  const arrive = async (path: string) => {
    await expect(page).toHaveURL(new URL(path, page.url()).href);
    await expect(heading(page)).toHaveText(PAGES.find((each) => each.path === path)!.heading);
  };
  await takenOver(page);
  for (const [name, path] of FOOTER_LINKS) {
    await footerLink(page, name).click();
    await arrive(path);
  }
  await followHeaderLink(page, "Placements");
  await arrive("/placements");
  expect(SECTIONS.length).toBeGreaterThan(0);
  for (const [name, address] of SECTIONS) {
    await followHeaderLink(page, name);
    const target = new URL(address, page.url());
    await expect(page).toHaveURL(target.href);
    await expect(shown(page, target.hash)).toBeInViewport();
    // The first of these links loads the home page afresh.
    await takenOver(page);
  }
}

test("nothing the app's pages do is refused by the policy", async ({ page }) => {
  await visitEverything(page);
});

test.describe("what the watch on every test sees", () => {
  const ELSEWHERE = "https://elsewhere.example.test/picture.png";
  test.use({ expected: [/elsewhere\.example\.test/] });

  test("includes whatever the policy refuses", async ({ page, problems }) => {
    await page.goto("/");
    await page.evaluate((source) => (new Image().src = source), ELSEWHERE);
    await expect.poll(() => problems).toContain(`refused by img-src: ${ELSEWHERE}`);
  });

  test("includes an error nothing catches", async ({ page, problems }) => {
    await page.goto("/");
    await page.evaluate(() => {
      setTimeout(() => {
        throw new Error("thrown at elsewhere.example.test");
      });
    });
    await expect.poll(() => problems.join()).toContain("thrown at elsewhere.example.test");
  });
});

// One at a time: each starts the stand-in service on the one port.
test.describe("with somewhere to report errors", () => {
  test.describe.configure({ mode: "default" });
  const MARK = "thrown-by-a-browser-test";
  test.use({ baseURL: process.env.E2E_REPORTING_URL, expected: [new RegExp(MARK)] });

  test("a failure of the app itself is reported", async ({ page }) => {
    const service = await errorIngest({ port: Number(process.env.E2E_INGEST_PORT) });
    try {
      await breakTheHeaderOnce(page, MARK);
      await page.goto("/");
      await expect(heading(page)).toHaveText("[Something went wrong]");
      await expect.poll(() => service.received(), { timeout: 20_000 }).toContain(MARK);
    } finally {
      await service.close();
    }
  });

  test("a browser error arrives, and the policy refuses nothing", async ({ page }) => {
    const service = await errorIngest({ port: Number(process.env.E2E_INGEST_PORT) });
    try {
      await visitEverything(page);
      const answer = await page.goto("/");
      const policy = answer?.headers()["content-security-policy"];
      expect(policy).toContain(`connect-src 'self' ${new URL(service.dsn).origin};`);
      // The reporting library is fetched after the page, so errors are thrown
      // until one arrives.
      await expect(async () => {
        await page.evaluate((mark) => {
          setTimeout(() => {
            throw new Error(mark);
          });
        }, MARK);
        await expect.poll(() => service.received(), { timeout: 1000 }).toContain(MARK);
      }).toPass({ timeout: 30_000 });
    } finally {
      await service.close();
    }
  });
});
