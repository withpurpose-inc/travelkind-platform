import { describe, expect, it } from "vitest";
import { dayAfter, startOfDay } from "../../src";

describe("a day as a date box sends it", () => {
  it("starts at midnight, UTC, and the next one a day later", () => {
    expect(startOfDay("2028-02-28")).toEqual(new Date("2028-02-28T00:00:00.000Z"));
    expect(dayAfter(startOfDay("2028-02-28")!)).toEqual(new Date("2028-02-29T00:00:00.000Z"));
  });

  it.each(["2029-02-29", "2030-13-01", "2030-1-1", "tomorrow", ""])(
    "is nothing for %j",
    (typed) => {
      expect(startOfDay(typed)).toBeUndefined();
    },
  );
});
