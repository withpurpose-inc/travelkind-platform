// The key a new term is saved under.
import { describe, expect, it } from "vitest";
import { keyFor } from "../../src";

describe("the key of a term", () => {
  it.each([
    ["Health", "health"],
    ["  Public Health & Policy ", "public_health_policy"],
    ["Éducation", "education"],
    ["a".repeat(60), "a".repeat(40)],
    // Cut where a word ends, so no key ends in a separator.
    [`${"a".repeat(39)} bbb`, "a".repeat(39)],
    ["Ends with a long word " + "x".repeat(30), "ends_with_a_long_word_xxxxxxxxxxxxxxxxxx"],
  ])("is made from %j", (label, key) => {
    expect(keyFor(label, new Set())).toBe(key);
  });

  it.each(["???", "日本語"])("is a plain word where %j has no letters or digits", (label) => {
    expect(keyFor(label, new Set())).toBe("term");
  });

  it("takes the next number where the kind has the key already", () => {
    expect(keyFor("Health", new Set(["health"]))).toBe("health_2");
    expect(keyFor("Health", new Set(["health", "health_2"]))).toBe("health_3");
    expect(keyFor("Health", new Set(["teaching"]))).toBe("health");
  });
});
