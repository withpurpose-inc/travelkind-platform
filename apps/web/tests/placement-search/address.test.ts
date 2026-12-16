// The address of the search, and what is read back from it.
import { describe, expect, it } from "vitest";
import { searchAddress } from "@/features/placement-search/address";
import { rawCriteriaOf } from "@/server/search-params";

describe("the address of a search", () => {
  it("is the plain address for nothing asked, and the first page", () => {
    expect(searchAddress({ page: 1 })).toBe("/placements");
  });

  it("keeps what was asked, and the page after the first", () => {
    expect(
      searchAddress({
        q: "records",
        mode: "remote",
        location: "Kenya",
        expertise: "health",
        page: 3,
      }),
    ).toBe("/placements?q=records&mode=remote&location=Kenya&expertise=health&page=3");
  });

  it("encodes words, so that they come back as they were", () => {
    const address = searchAddress({ q: "a&b=c d#e", location: "Zürich?", page: 1 });
    expect(address).not.toContain("#");
    const params = Object.fromEntries(new URL(address, "https://x.test").searchParams);
    expect(rawCriteriaOf(params)).toEqual({ q: "a&b=c d#e", location: "Zürich?" });
  });
});

describe("the criteria an address says", () => {
  it("takes the first of a name given twice, and the names core knows", () => {
    expect(rawCriteriaOf({ q: ["one", "two"], mode: "remote", other: "x", page: "2" })).toEqual({
      q: "one",
      mode: "remote",
      page: "2",
    });
  });

  it("says nothing for what is not given, or given as nothing", () => {
    expect(rawCriteriaOf({})).toEqual({});
    expect(rawCriteriaOf({ q: [], mode: undefined })).toEqual({});
  });
});
