// Colours are written in ui/tokens.css and nowhere else.
import { describe, expect, it } from "vitest";
import { readSource, sources, TOKENS_FILE } from "./css";

const NAMED = [
  "black white red green blue yellow orange purple gray grey pink brown navy teal",
  "silver maroon olive lime aqua fuchsia cyan magenta gold beige ivory indigo violet",
  "coral salmon crimson tan khaki plum orchid turquoise",
]
  .join(" ")
  .replaceAll(" ", "|");
// A colour name standing alone, not part of a token or word such as --brand-red.
const NAME = `(?<![-\\w])(?:${NAMED})(?![-\\w])`;
const LITERAL = new RegExp(
  [
    // A hex colour.
    "#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\\b",
    // A colour function.
    "\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\\(",
    // A colour name in a colour declaration or an arbitrary utility.
    `(?:color|background|fill|stroke|border|outline|shadow)[\\w-]*\\s*:[^;{}\\n]*${NAME}`,
    `-\\[${NAME}\\]`,
  ].join("|"),
  "i",
);

describe("colour literals", () => {
  it.each([
    "color: #fff;",
    'className="bg-[#383838]"',
    "fill: #11223344",
    "box-shadow: 0 0 1px rgba(0, 0, 0, 0.1)",
    "color: oklch(70% 0.1 200)",
    "color: HSL(10 20% 30%)",
    "color: white;",
    "background: linear-gradient(red, transparent)",
    'style={{ borderColor: "navy" }}',
    'className="text-[crimson]"',
  ])("are recognised in %s", (text) => {
    expect(LITERAL.test(text)).toBe(true);
  });

  it.each([
    "color: var(--text-primary)",
    'href="#main"',
    "color: currentColor",
    "color-mix(in srgb, var(--focus-ring) 10%, transparent)",
    "background: var(--brand-red)",
    "white-space: nowrap",
    "border-color: transparent",
    'className="whitespace-nowrap text-ink"',
  ])("are not seen in %s", (text) => {
    expect(LITERAL.test(text)).toBe(false);
  });

  it("are scanned for in every stylesheet and component", () => {
    expect(sources).toEqual(
      expect.arrayContaining(["app/globals.css", "app/layout.tsx", TOKENS_FILE]),
    );
    expect(LITERAL.test(readSource(TOKENS_FILE))).toBe(true);
  });

  it("appear only in the tokens", () => {
    const offending = sources
      .filter((file) => file !== TOKENS_FILE)
      .filter((file) => LITERAL.test(readSource(file)));
    expect(offending).toEqual([]);
  });
});
