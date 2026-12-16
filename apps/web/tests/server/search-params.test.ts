// What is read from a page's address.
import { describe, expect, it } from "vitest";
import { onlyValue, pageAsked } from "@/server/search-params";

describe("a value in an address", () => {
  it("is taken when given once, and not when given twice or not at all", () => {
    expect(onlyValue("a")).toBe("a");
    expect(onlyValue("")).toBe("");
    expect(onlyValue(["a", "b"])).toBeUndefined();
    expect(onlyValue(undefined)).toBeUndefined();
  });

  it("names a page only as a whole number above none, and otherwise the first", () => {
    expect(pageAsked("3")).toBe(3);
    for (const given of [undefined, "0", "-2", "two", ["2", "3"]]) {
      expect(pageAsked(given)).toBe(1);
    }
  });
});
