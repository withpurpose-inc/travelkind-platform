// What a published placement is found by (docs/03 §2).
import { describe, expect, it } from "vitest";
import { listingOf, placementForm } from "../../src";
import { FORM } from "./memory";

describe("the listing of a placement", () => {
  it("holds the public answers in words, and the keys the filters read", () => {
    const listing = listingOf(FORM, {
      title: "Records and training",
      location: "Nairobi, Kenya",
      delivery_mode: "remote",
      expertise: ["health", "water"],
    });
    expect(listing).toEqual({
      text: "Records and training\nNairobi, Kenya",
      mode: "remote",
      location: "Nairobi, Kenya",
      expertise: ["health", "water"],
    });
  });

  it("never holds an answer to a field that is not public, nor a choice's key as words", () => {
    const listing = listingOf(FORM, {
      title: "Open words",
      summary: "secretword",
      delivery_mode: "remote",
    });
    expect(listing.text).toBe("Open words");
    expect(listing.text).not.toContain("secretword");
    expect(listing.text).not.toContain("remote");
  });

  it("is empty of filters where nothing is answered", () => {
    expect(listingOf(FORM, {})).toEqual({
      text: "",
      mode: undefined,
      location: undefined,
      expertise: [],
    });
  });

  it("reads the placement form's own fields", () => {
    const listing = listingOf(placementForm(), {
      title: "A title",
      short_summary: "Help with records",
      location: "Kenya",
      delivery_mode: "combined",
      expertise: ["health"],
    });
    expect(listing).toMatchObject({
      text: "A title\nKenya\nHelp with records",
      mode: "combined",
      expertise: ["health"],
    });
  });
});
