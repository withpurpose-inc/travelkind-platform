import { describe, expect, it } from "vitest";
import { contrast, readSource, readTokens, resolveToken, TOKENS_FILE } from "./css";

const tokens = readTokens(readSource(TOKENS_FILE));
const colour = (name: string) => resolveToken(tokens, name);
const names = [...tokens.keys()];

// WCAG 2.2 AA: 4.5:1 for normal text, 3:1 for focus indicators and the edges
// that show where a field is.
const TEXT_MINIMUM = 4.5;
const NON_TEXT_MINIMUM = 3;
const SIZE = /^(-?[\d.]+(rem|px|em)|clamp\(.+\))$/;

const SURFACES = ["page", "raised", "sunken", "accent"].map((name) => `--surface-${name}`);
const TEXT = ["primary", "secondary", "body", "link", "danger", "success"].map(
  (name) => `--text-${name}`,
);
const onSurfaces = (text: string) => SURFACES.map((surface) => [text, surface]);

const statusPairs = names
  .filter((name) => /^--status-\w+-text$/.test(name))
  .map((name) => [name, name.replace(/-text$/, "-bg")]);

// Every place the design puts text on a colour: [text, background].
const PAIRS = [
  ...TEXT.flatMap(onSurfaces),
  ["--text-on-inverse", "--surface-inverse"],
  ["--action-primary-text", "--action-primary-bg"],
  ["--action-primary-text", "--action-primary-bg-hover"],
  ["--action-danger-text", "--action-danger-bg"],
  ...onSurfaces("--action-secondary-text"),
  ...onSurfaces("--action-quiet-text"),
  ...statusPairs,
];

describe("contrast measurement", () => {
  it("gives the known ratios", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#FFFFFF", "#FFFFFF")).toBe(1);
  });

  it("rejects the handoff's link colour on the accent surface", () => {
    expect(contrast("#7E6A8C", colour("--surface-accent"))).toBeLessThan(TEXT_MINIMUM);
  });

  it("refuses unknown tokens and values that are not colours", () => {
    expect(() => resolveToken(tokens, "--no-such-token")).toThrow("Unknown token");
    expect(() => contrast("transparent", "#FFFFFF")).toThrow("Not a six-digit colour");
    expect(() => resolveToken(new Map([["--a", "var(--a)"]]), "--a")).toThrow("refers to itself");
    expect(() => readTokens(":root { --a: #000000; --a: #ffffff; }")).toThrow("declared twice");
  });
});

describe("brand colours", () => {
  it("writes each colour value once", () => {
    const literals = [...tokens.values()]
      .filter((value) => value.startsWith("#"))
      .map((value) => value.toLowerCase());
    expect(literals.filter((value, index) => literals.indexOf(value) !== index)).toEqual([]);
  });
});

describe("text colours", () => {
  it.each(PAIRS)("%s is readable on %s", (text, background) => {
    expect(contrast(colour(text), colour(background))).toBeGreaterThanOrEqual(TEXT_MINIMUM);
  });

  it("measures every colour token meant for text", () => {
    // Any --text-* value that is not a size is a colour, however it is written.
    const textColours = names.filter(
      (name) =>
        (name.startsWith("--text-") && !SIZE.test(colour(name))) ||
        /^--(action|status)-[\w-]+-text$/.test(name),
    );
    const measured = new Set(PAIRS.map(([text]) => text));
    expect(textColours.filter((name) => !measured.has(name))).toEqual([]);
  });

  it("includes all six status colours", () => {
    expect(statusPairs).toHaveLength(6);
  });

  // A field and its choices lie on a card, over the page.
  it.each(["--surface-raised", "--surface-page"])("shows a field's edge on %s", (surface) => {
    const ratio = contrast(colour("--border-field"), colour(surface));
    expect(ratio).toBeGreaterThanOrEqual(NON_TEXT_MINIMUM);
  });

  it("rejects the handoff's strong border for a field's edge", () => {
    const ratio = contrast(colour("--border-strong"), colour("--surface-raised"));
    expect(ratio).toBeLessThan(NON_TEXT_MINIMUM);
  });

  it.each(SURFACES)("shows the focus ring on %s", (surface) => {
    const ratio = contrast(colour("--focus-ring"), colour(surface));
    expect(ratio).toBeGreaterThanOrEqual(NON_TEXT_MINIMUM);
  });
});
