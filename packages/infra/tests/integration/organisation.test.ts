// Saving organisation details on a real database (docs/03 §1, §4).
import { scrubError, type OrganisationRepository } from "@travelkind/core";
import { setTimeout as wait } from "node:timers/promises";
import { inspect } from "node:util";
import { describe, expect, it } from "vitest";
import { ANSWERS, organisationApp, submission } from "./organisation-app";

const app = organisationApp();

// Time enough for a second save to look, if nothing holds it back.
const MEETING_MS = 500;

// The repository, with each of two saves kept at its first look until the other
// has looked too, or evidently can't.
function lookingTogether(): OrganisationRepository {
  let looked = 0;
  let meet = () => {};
  const both = new Promise<void>((resolve) => (meet = resolve));
  return {
    ...app.organisations,
    async ofMember(context, userId) {
      const found = await app.organisations.ofMember(context, userId);
      looked += 1;
      if (looked === 2) meet();
      await Promise.race([both, wait(MEETING_MS)]);
      return found;
    },
  };
}

const organisations = () =>
  app.rows<{ status: string; version: number; details: object }>(
    "SELECT status, version, details FROM organisation",
  );
const history = () =>
  app.rows<{ action: string; before: object; after: object; actor_role: string }>(
    "SELECT action, before, after, actor_role FROM audit_event ORDER BY at",
  );

describe("saving organisation details", () => {
  it("makes the organisation, ready to sign, and records no answer", async () => {
    const host = await app.host("owner");
    await expect(app.save(host, submission())).resolves.toMatchObject({ outcome: "saved" });
    expect(await organisations()).toEqual([
      { status: "ready_to_sign", version: 1, details: ANSWERS },
    ]);
    expect(await history()).toEqual([
      {
        action: "organisation.created",
        before: null,
        after: { status: "ready_to_sign" },
        actor_role: "host_member",
      },
    ]);
  });

  it("makes one organisation of two first saves at once", async () => {
    const host = await app.host("owner");
    const together = lookingTogether();
    const save = () => app.save(host, submission(), together);
    const results = await Promise.all([save(), save()]);
    expect(results.map(({ outcome }) => outcome).sort()).toEqual(["saved", "stale"]);
    expect(await organisations()).toHaveLength(1);
    expect(await history()).toHaveLength(1);
  });

  it("makes one for each of two people saving at once", async () => {
    const hosts = [await app.host("one"), await app.host("two")];
    const results = await Promise.all(hosts.map((host) => app.save(host, submission())));
    expect(results.map(({ outcome }) => outcome)).toEqual(["saved", "saved"]);
    expect(await organisations()).toHaveLength(2);
  });

  it("takes one of two changes made to the same version at once", async () => {
    const host = await app.host("owner");
    await app.save(host, submission());
    const change = (name: string) =>
      app.save(
        host,
        submission({ organisationVersion: 1, entries: { ...ANSWERS, organisation_name: name } }),
      );
    const results = await Promise.all([change("First"), change("Second")]);
    expect(results.map(({ outcome }) => outcome).sort()).toEqual(["saved", "stale"]);
    expect(await organisations()).toMatchObject([{ version: 2 }]);
  });

  it("writes nothing when the record of the change can't be written", async () => {
    const host = await app.host("owner");
    await app.rows("ALTER TABLE audit_event ADD CONSTRAINT refused CHECK (false) NOT VALID");
    await expect(app.save(host, submission())).rejects.toMatchObject({
      cause: { constraint: "refused" },
    });
    expect(await organisations()).toEqual([]);
    expect(await app.rows("SELECT 1 FROM organisation_member")).toEqual([]);
  });

  it("keeps the answers out of what a failed save reports", async () => {
    const host = await app.host("owner");
    await app.rows("ALTER TABLE organisation ADD CONSTRAINT refused CHECK (false) NOT VALID");
    const failed: Error = await app.save(host, submission()).then(
      () => new Error("saved"),
      (error: Error) => error,
    );
    const whole = (error: Error) => inspect(error, { depth: 10 });
    // The failure as it happens holds them.
    expect(whole(failed)).toContain(ANSWERS.identified_need);
    const reported = whole(scrubError(failed));
    expect(reported).toContain("refused");
    for (const answer of Object.values(ANSWERS)) expect(reported).not.toContain(answer);
  });
});
