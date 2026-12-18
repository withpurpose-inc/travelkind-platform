// What Admin lists of applications, as the database answers it: only what was
// sent, narrowed by each filter and by several together (docs/03 §3, D07a).
import type { Actor, OverviewCriteria } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { APPLICATION_LINKS, addVolunteer, draftedBy, publishedSlug } from "./applications-fixture";
import {
  SAID,
  admin,
  create,
  current,
  host,
  otherHost,
  sent,
  services,
  shown,
  useServices,
} from "./placements-fixture";

useServices();

// A second Host's live placement.
async function otherSlug() {
  const { id } = await create(otherHost);
  await services.placements.save(otherHost, await shown(id), sent({ title: "Elsewhere" }));
  await services.placements.submit(otherHost, await shown(id));
  await services.placements.review.approveAndPublish(admin, await shown(id), SAID);
  return (await current(id)).placement.slug!;
}

async function applied(who: Actor, slug: string, send = true) {
  const { id, at } = await draftedBy(who, slug);
  if (send) await services.applications.apply.submit(who, await at(), APPLICATION_LINKS);
  return id;
}

async function three() {
  const [ours, theirs] = [await publishedSlug(), await otherSlug()];
  const first = await applied(await addVolunteer("first@example.test"), ours);
  const second = await applied(await addVolunteer("second@example.test"), theirs);
  const draft = await applied(await addVolunteer("third@example.test"), ours, false);
  const found = async (criteria?: OverviewCriteria) =>
    (await services.applications.read.overview(admin, 1, criteria))!;
  const listed = async (criteria?: OverviewCriteria) =>
    (await found(criteria)).page.items.map(({ application }) => application.id);
  const placementOf = async (id: string) =>
    (await services.applications.read.forReview(admin, id))!.placement;
  return { first, second, draft, found, listed, placementOf };
}

const today = () => new Date().toISOString().slice(0, 10);

describe("Admin's list of applications", () => {
  it("holds what was sent, the latest first, with every placement applied to", async () => {
    const { first, second, draft, found, listed } = await three();
    await expect(listed()).resolves.toEqual([second, first]);
    await expect(services.applications.read.forReview(admin, draft)).resolves.toBeUndefined();
    expect((await found()).placements).toHaveLength(2);
  });

  it("is narrowed by Host, placement, status and date, and by several at once", async () => {
    const { first, second, listed, placementOf } = await three();
    const [ours, theirs] = [await placementOf(first), await placementOf(second)];
    await expect(listed({ organisationId: ours.organisationId })).resolves.toEqual([first]);
    await expect(listed({ placementId: theirs.id })).resolves.toEqual([second]);
    await expect(listed({ status: "submitted", from: today(), to: today() })).resolves.toHaveLength(
      2,
    );
    await expect(listed({ status: "selected" })).resolves.toEqual([]);
    await expect(listed({ from: "2100-01-01" })).resolves.toEqual([]);
    await expect(listed({ to: "2000-01-01" })).resolves.toEqual([]);
    await expect(
      listed({ organisationId: ours.organisationId, placementId: theirs.id }),
    ).resolves.toEqual([]);
  });

  it("keeps each note to Admin, signed with who wrote it", async () => {
    const { first } = await three();
    await services.applications.notes.add(admin, first, "[Private]");
    const reviewed = await services.applications.read.forReview(admin, first);
    expect(reviewed?.notes).toMatchObject([{ body: "[Private]", by: "admin@example.test" }]);
    const hosted = await services.applications.read.candidate(host, first);
    expect(JSON.stringify(hosted)).not.toContain("[Private]");
    await expect(services.applications.read.overview(host, 1)).resolves.toBeUndefined();
  });
});
