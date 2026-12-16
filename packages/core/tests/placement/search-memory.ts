// A stand-in for the database's search of the live placements, which the
// database's own tests hold to account: words found anywhere in the text, and the
// other filters as they are.
import {
  isLive,
  type Placement,
  type PlacementCriteria,
  type PlacementListing,
  type PlacementRepository,
  type PlacementSubmission,
} from "../../src";

type Searching = Pick<
  PlacementRepository,
  "countPublished" | "searchPublished" | "listLive" | "setListing"
>;

export function searchMemory(
  saved: ReadonlyMap<string, Placement>,
  submitted: ReadonlyArray<PlacementSubmission>,
) {
  // What each is found by, as the repository keeps it beside the placement.
  const listings = new Map<string, PlacementListing>();
  const liveOnes = () =>
    [...saved.values()].filter(isLive).flatMap((one) => {
      const submission = submitted.find(({ id }) => id === one.publishedSubmissionId);
      return submission ? [{ placement: one, submission }] : [];
    });
  const matching = ({ q, mode, location, expertise }: PlacementCriteria) =>
    liveOnes()
      .flatMap((found) => {
        const listing = listings.get(found.placement.id);
        return listing ? [{ ...found, listing }] : [];
      })
      .filter(({ listing }) => {
        const text = listing.text.toLowerCase();
        return (
          (q ?? "")
            .toLowerCase()
            .split(" ")
            .every((word) => text.includes(word)) &&
          (!mode || listing.mode === mode) &&
          (!location || (listing.location ?? "").toLowerCase().includes(location.toLowerCase())) &&
          (!expertise || listing.expertise.includes(expertise))
        );
      })
      .sort((a, b) => b.placement.number - a.placement.number)
      .map(({ placement, submission }) => ({ placement, submission }));
  const repository: Searching = {
    async countPublished(_, criteria) {
      return matching(criteria).length;
    },
    async searchPublished(_, criteria, { limit, offset }) {
      return matching(criteria).slice(offset, offset + limit);
    },
    async listLive() {
      return liveOnes();
    },
    async setListing(_, placementId, listing) {
      listings.set(placementId, listing);
    },
  };
  return { listings, repository };
}
