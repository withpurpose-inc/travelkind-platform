// The address a publication gives, and the form a placement is described by.
import { describe, expect, it } from "vitest";
import {
  currentForm,
  developPlacements,
  placementForm,
  type Placement,
  type PlacementSubmission,
} from "../../src";
import { publication } from "../../src/placement/publication";
import { HOST, placements } from "./memory";

const FORM = placementForm();
const placement = { number: 3 } as Placement;
const approved = (title?: string): PlacementSubmission => ({
  id: "s1",
  placementId: "p1",
  submittedBy: "u1",
  submittedAt: new Date(0),
  formVersion: 1,
  answers: Object.fromEntries(title === undefined ? [] : [["title", title]]),
  images: [],
});

describe("a publication", () => {
  it("points to the approved submission, under an address from its title", () => {
    expect(publication(placement, approved("New roof"), FORM)).toEqual({
      publishedSubmissionId: "s1",
      slug: "new-roof-3",
      listing: { text: "New roof", mode: undefined, location: undefined, expertise: [] },
    });
    expect(publication(placement, approved(), FORM)).toMatchObject({ slug: "placement-3" });
  });

  it("keeps the address first given, whatever the title has become", () => {
    const published = { ...placement, slug: "old-roof-3" };
    expect(publication(published, approved("New roof"), FORM)).toMatchObject({
      slug: "old-roof-3",
    });
  });
});

describe("the form of a placement", () => {
  it("is the app's own unless another is given", async () => {
    expect(placementForm()).toEqual(currentForm("placement"));
    const { transaction, organisations, audit, repository, media } = placements();
    const develop = developPlacements({
      transaction,
      organisations,
      audit,
      media: media.repository,
      placements: repository,
    });
    await expect(develop.create(HOST)).resolves.toMatchObject({
      placement: { formVersion: currentForm("placement").version },
    });
  });
});
