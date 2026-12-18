// The limit on the applications a Volunteer has open, kept when two are sent at
// the same moment (docs/03 §3).
import { describe, expect, it } from "vitest";
import { APPLICATION_LINKS, addVolunteer, draftedBy, publishedSlug } from "./applications-fixture";
import {
  admin,
  services,
  SAID,
  shown,
  submitted,
  useServices,
  whereRequestsRunJobs,
} from "./placements-fixture";

useServices();

async function anotherSlug() {
  const id = await submitted("Another made-up placement");
  await services.placements.review.approveAndPublish(admin, await shown(id), SAID);
  return (await services.placements.forReview(admin, id))!.placement.slug!;
}

describe("the limit on applications at once", () => {
  it("counts a send made at the same moment as another, so that only one gets through", async () => {
    const who = await addVolunteer("limited@example.test");
    const first = await draftedBy(who, await publishedSlug());
    const second = await draftedBy(who, await anotherSlug());
    await whereRequestsRunJobs(
      async (limited) => {
        const sends = [first, second].map(async ({ at }) =>
          limited.applications.apply.submit(who, await at(), APPLICATION_LINKS),
        );
        const outcomes = (await Promise.all(sends)).map(({ outcome }) => outcome);
        expect(outcomes.sort()).toEqual(["limit", "submitted"]);
      },
      { MAX_ACTIVE_APPLICATIONS: "1" },
    );
  });
});
