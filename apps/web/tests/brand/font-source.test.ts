// Fonts are chosen in ui/tokens.css and loaded in app/fonts.ts, nowhere else.
import { describe, expect, it } from "vitest";
import { FONT_LOADER_FILE, readSource, sources, TOKENS_FILE } from "./css";

// A family written by hand instead of taken from a --font-… token.
const OWN_FAMILY = {
  css: /(?<![-\w])(?:font-family|font)\s*:\s*(?!var\(--font-|inherit\b)[^\s;}]/i,
  // Style props and arbitrary utilities. A number in font-[…] is a weight.
  component: /fontFamily\s*:(?!\s*["'`](?:var\(--font-|inherit))|\bfont-\[(?!var\(--font-|\d)/,
};

const ownFamily = (file: string) => (file.endsWith(".css") ? OWN_FAMILY.css : OWN_FAMILY.component);

describe("hand-written font families", () => {
  it.each([
    ["a.css", "font-family: Arial, sans-serif;"],
    ["a.css", "font: 16px/1.5 serif;"],
    ["a.css", "font-family:'Bebas Neue';"],
    ["a.tsx", 'style={{ fontFamily: "Georgia" }}'],
    ["a.tsx", 'className="font-[Inter]"'],
  ])("are recognised in %s: %s", (file, text) => {
    expect(ownFamily(file).test(text)).toBe(true);
  });

  it.each([
    ["a.css", "font-family: var(--font-sans);"],
    ["a.css", "font-family: inherit;"],
    ["a.css", "font-weight: 600; font-size: 1rem;"],
    ["a.tsx", 'style={{ fontFamily: "var(--font-wordmark)" }}'],
    ["a.tsx", 'className="font-wordmark font-[650]"'],
    ["a.tsx", "const wordmark = { font: wordmarkFont };"],
  ])("are not seen in %s: %s", (file, text) => {
    expect(ownFamily(file).test(text)).toBe(false);
  });

  it("appear only in the tokens", () => {
    const offending = sources
      .filter((file) => file !== TOKENS_FILE)
      .filter((file) => ownFamily(file).test(readSource(file)));
    expect(offending).toEqual([]);
  });
});

describe("font loading", () => {
  it("happens only in the font loader", () => {
    const loaders = sources.filter((file) => /from ["']next\/font\//.test(readSource(file)));
    expect(loaders).toEqual([FONT_LOADER_FILE]);
  });
});

describe("the wordmark font", () => {
  it("is used by the brand lockup only", () => {
    const users = sources.filter((file) => /font-wordmark|--font-wordmark/.test(readSource(file)));
    expect(users.sort()).toEqual(["ui/brand-lockup.tsx", "ui/theme.css", TOKENS_FILE]);
  });
});
