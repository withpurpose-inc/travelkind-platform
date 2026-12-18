// What M3 promises about who may see and change an application, checked as the
// database answers (docs/07, M3 exit): a sent application reaches its own Host at
// once and no other; a draft reaches no one but its Volunteer; a support note
// reaches only Admin; and Admin moves no application on.
import type { Actor } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { APPLICATION_LINKS, addVolunteer, draftedBy, publishedSlug } from "./applications-fixture";
import { admin, host, otherHost, rows, services, useServices } from "./placements-fixture";

useServices();

const links = APPLICATION_LINKS;

// The page a person holds of an application, which a change is made from.
const recordOf = async (id: string) => ({
  id,
  recordVersion: (await services.applications.read.forReview(admin, id))!.application.version,
});

async function sent(who: Actor, slug: string) {
  const { id, at } = await draftedBy(who, slug);
  await services.applications.apply.submit(who, await at(), links);
  return id;
}

async function selected(who: Actor, slug: string) {
  const id = await sent(who, slug);
  await services.applications.decide.select(host, await recordOf(id), "[Welcome]", links);
  return id;
}

// What each application is, in the order made.
const statuses = () =>
  rows<{ number: string; status: string }>(
    "SELECT number, status FROM application ORDER BY number",
  );

describe("a sent application", () => {
  it("is read at once by its own Host, and by no other", async () => {
    const id = await sent(await addVolunteer("applicant@example.test"), await publishedSlug());
    const { candidate, listCandidates, candidateGroups } = services.applications.read;
    await expect(candidate(host, id)).resolves.toMatchObject({ application: { id } });
    await expect(candidate(otherHost, id)).resolves.toBeUndefined();
    const idsOf = async (who: Actor) => JSON.stringify(await listCandidates(who, 1)).includes(id);
    expect(await idsOf(host)).toBe(true);
    expect(await idsOf(otherHost)).toBe(false);
    // The dashboard counts it for the Host who owns it, and shows no other Host a thing.
    const groups = await candidateGroups(host, 5);
    expect(groups?.map(({ counts }) => counts.submitted)).toEqual([1]);
    await expect(candidateGroups(otherHost, 5)).resolves.toEqual([]);
  });
});

describe("a draft", () => {
  it("is read by its Volunteer alone: not the Host, not Admin, not another Volunteer", async () => {
    const slug = await publishedSlug();
    const [who, other] = [
      await addVolunteer("drafter@example.test"),
      await addVolunteer("x@example.test"),
    ];
    const { id } = await draftedBy(who, slug);
    const { mine, candidate, forReview, overview, listCandidates } = services.applications.read;
    await expect(mine(who, id)).resolves.toMatchObject({ application: { id } });
    await expect(mine(other, id)).resolves.toBeUndefined();
    await expect(candidate(host, id)).resolves.toBeUndefined();
    await expect(forReview(admin, id)).resolves.toBeUndefined();
    expect(JSON.stringify(await listCandidates(host, 1))).not.toContain(id);
    expect(JSON.stringify(await overview(admin, 1))).not.toContain(id);
  });
});

describe("a support note", () => {
  it("is in no response made to a Host or a Volunteer, and in Admin's", async () => {
    const who = await addVolunteer("noted@example.test");
    const id = await selected(who, await publishedSlug());
    const note = "[Private note, not for the Host or the Volunteer]";
    await services.applications.notes.add(admin, id, note);
    const { candidate, candidateGroups, listCandidates, mine, myApplications } =
      services.applications.read;
    const toHost = [
      await candidate(host, id),
      await candidateGroups(host, 5),
      await listCandidates(host, 1),
    ];
    const toVolunteer = [await mine(who, id), await myApplications(who, 1)];
    for (const response of [...toHost, ...toVolunteer]) {
      expect(response).toBeDefined();
      expect(JSON.stringify(response)).not.toContain(note);
    }
    expect(JSON.stringify(await services.applications.read.forReview(admin, id))).toContain(note);
  });
});

describe("Admin", () => {
  it("moves no application on: every step is refused and every status stays", async () => {
    const slug = await publishedSlug();
    const waiting = await sent(await addVolunteer("waiting@example.test"), slug);
    const offered = await selected(await addVolunteer("offered@example.test"), slug);
    const draft = (await draftedBy(await addVolunteer("draft@example.test"), slug)).id;
    const before = await statuses();
    const { decide, respond, commit, apply } = services.applications;
    const refused = [
      await decide.select(admin, await recordOf(waiting), "x", links),
      await decide.notSelect(admin, await recordOf(waiting), "x", links),
      await respond.withdraw(admin, await recordOf(waiting), links),
      await respond.decline(admin, await recordOf(offered), links),
      await commit(admin, await recordOf(offered), "any", links),
      await apply.submit(admin, { id: draft, recordVersion: 1 }, links),
      await apply.discard(admin, { id: draft, recordVersion: 1 }),
    ];
    for (const result of refused) expect(["denied", "none"]).toContain(result.outcome);
    expect(await statuses()).toEqual(before);
  });
});
