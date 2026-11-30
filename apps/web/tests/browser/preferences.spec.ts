// What a reader has asked of their device: forced colours, a dark theme and less
// motion (docs/06, "UI alignment").
import { expect, shown, test } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

for (const [name, selector] of [
  ["main action", "main section:first-of-type a"],
  ["Sign in or Menu control", "header :is(button, nav a[href='/sign-in'])"],
]) {
  test(`the ${name} keeps its border in forced colours`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    const border = await shown(page, selector)
      .first()
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          drawn: `${style.borderTopStyle} ${parseFloat(style.borderTopWidth) >= 1}`,
          apart: style.borderTopColor !== style.backgroundColor,
        };
      });
    expect(border).toEqual({ drawn: "solid true", apart: true });
  });
}

test("stays light for a reader whose system is dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(247, 250, 250)");
  await expect(page.locator("body")).toHaveCSS("color", "rgb(38, 61, 71)");
  // Controls and scroll bars the browser draws stay light too.
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
});

for (const [motion, behaviour] of [
  ["no-preference", "smooth"],
  ["reduce", "auto"],
] as const) {
  test(`scrolls ${behaviour} when motion is ${motion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await expect(page.locator("html")).toHaveCSS("scroll-behavior", behaviour);
  });
}
