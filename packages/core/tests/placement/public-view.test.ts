// What anyone may be shown of a published placement (docs/03 §2). What it gives
// is tried through the page and the search; here, what it refuses.
import { describe, expect, it } from "vitest";
import { publicView } from "../../src/placement/public-view";
import type { PublishedPlacement } from "../../src";
import { FORM } from "./memory";

const published = (slug?: string): PublishedPlacement => ({
  placement: {
    id: "p1",
    version: 1,
    organisationId: "o1",
    number: 4,
    status: "published",
    answers: {},
    formVersion: 1,
    updatedAt: new Date(0),
    slug,
  },
  submission: {
    id: "s1",
    placementId: "p1",
    submittedBy: "u1",
    submittedAt: new Date(0),
    answers: { title: "Records" },
    formVersion: 1,
    images: [],
  },
});

describe("the public view of a placement", () => {
  it("is nothing for one with no address to lead to", () => {
    expect(publicView(FORM, published(), undefined)).toBeUndefined();
    expect(publicView(FORM, published("records-4"), undefined)).toMatchObject({
      slug: "records-4",
      host: undefined,
    });
  });
});
