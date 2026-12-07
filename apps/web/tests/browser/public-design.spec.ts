// How the home page and the page for hosts are laid out: what is on the first
// screen, where the mountains sit, and which way the stages are joined.
import { siteCopy } from "../../src/features/site/copy";
import { expect, shown, test, WIDE } from "./fixtures";

const PAGES = [
  { path: "/", action: siteCopy.hero.action, note: siteCopy.hero.note },
  { path: "/for-hosts", action: siteCopy.hosts.create, note: siteCopy.hosts.note },
];

for (const { path, action, note } of PAGES) {
  test(`${path} opens with its heading and main action on the first screen`, async ({ page }) => {
    await page.goto(path);
    await expect(shown(page, "h1")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("link", { name: action })).toBeInViewport({ ratio: 1 });
  });

  test(`${path} sets the mountains across the screen, below the words`, async ({ page }) => {
    await page.goto(path);
    const range = (await shown(page, "main section:first-of-type > svg").boundingBox())!;
    const words = (await page.getByText(note).boundingBox())!;
    expect(range.y).toBeGreaterThanOrEqual(words.y + words.height);
    expect(range.x).toBe(0);
    expect(range.width).toBe(await page.evaluate(() => document.documentElement.clientWidth));
    expect(range.height).toBeGreaterThanOrEqual(100);
  });

  test(`${path} joins each stage to the next, and not the last`, async ({ page }) => {
    await page.goto(path);
    const stages = shown(page, "main ol > li");
    const lines = await stages.evaluateAll((all) =>
      all.map((stage, at) => {
        const line = getComputedStyle(stage, "::after");
        if (line.content === "none") return "none";
        const box = stage.getBoundingClientRect();
        const next = all[at + 1].getBoundingClientRect();
        // The line is as long as the gap it fills, the way the cards run.
        return parseFloat(line.borderTopWidth) > 0
          ? `across ${parseFloat(line.width) - (next.left - box.right)}`
          : `down ${parseFloat(line.height) - (next.top - box.bottom)}`;
      }),
    );
    const way = page.viewportSize()!.width >= WIDE ? "across 0" : "down 0";
    expect(lines).toEqual([way, way, "none"]);
  });
}

// A picture cropped to fill a box wider than its own shape loses its top.
for (const width of [280, 1280, 2400]) {
  test(`the mountains' tips are whole on a screen ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const cut = await shown(page, "main section:first-of-type > svg").evaluate((range) => {
      const shape = (range as SVGSVGElement).viewBox.baseVal;
      const box = range.getBoundingClientRect();
      return Math.max(0, Math.round((box.width * shape.height) / shape.width - box.height));
    });
    expect(cut).toBe(0);
  });
}
