// Colours are written in ui/tokens.css and nowhere else.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { read, webRoot } from "./css";

// A hex colour, or a colour function.
const LITERAL =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i;
const TOKENS = "ui/tokens.css";

const sources = fs
  .readdirSync(path.join(webRoot, "src"), { recursive: true, encoding: "utf8" })
  .filter((file) => /\.(css|tsx?)$/.test(file));

describe("colour literals", () => {
  it.each([
    "color: #fff;",
    'className="bg-[#383838]"',
    "fill: #11223344",
    "box-shadow: 0 0 1px rgba(0, 0, 0, 0.1)",
    "color: oklch(70% 0.1 200)",
    "color: HSL(10 20% 30%)",
  ])("are recognised in %s", (text) => {
    expect(LITERAL.test(text)).toBe(true);
  });

  it.each([
    "color: var(--text-primary)",
    'href="#main"',
    "color: currentColor",
    "color-mix(in srgb, var(--focus-ring) 10%, transparent)",
  ])("are not seen in %s", (text) => {
    expect(LITERAL.test(text)).toBe(false);
  });

  it("are scanned for in every stylesheet and component", () => {
    expect(sources).toEqual(expect.arrayContaining(["app/globals.css", "app/layout.tsx", TOKENS]));
    expect(LITERAL.test(read(`src/${TOKENS}`))).toBe(true);
  });

  it("appear only in the tokens", () => {
    const offending = sources
      .filter((file) => file !== TOKENS)
      .filter((file) => LITERAL.test(read(`src/${file}`)));
    expect(offending).toEqual([]);
  });
});
