// An application through the services as the app has them, from the first start
// to the commitment and the fee quoted then (docs/03 §3).
import type { Actor } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import {
  APPLICATION_LINKS,
  FEE,
  addVolunteer,
  applicationAnswers,
  publishedSlug,
  setFee,
} from "./applications-fixture";
import { admin, host, otherHost, rows, services, useServices } from "./placements-fixture";

useServices();

const links = APPLICATION_LINKS;

const volunteer = (name = "volunteer") => addVolunteer(`${name}@example.test`);

const proceed = async <Result extends { outcome: string }>(
  done: Promise<Result>,
  outcome: string,
) => {
  const result = await done;
  expect(result.outcome).toBe(outcome);
  return result;
};

async function selected(who: Actor, slug: string) {
  const { apply, decide } = services.applications;
  const started = await proceed(apply.start(who, slug), "started");
  const { id } = (started as { application: { id: string } }).application;
  const at = async () => ({
    id,
    recordVersion: (await services.applications.read.mine(who, id))!.application.version,
  });
  await proceed(apply.save(who, await at(), applicationAnswers()), "saved");
  await proceed(apply.submit(who, await at(), links), "submitted");
  const asHost = await services.applications.read.candidate(host, id);
  await proceed(
    decide.select(host, { id, recordVersion: asHost!.application.version }, "[Welcome]", links),
    "decided",
  );
  return { id, at };
}

describe("an application through the services", () => {
  it("is applied to, sent, selected, and committed to with the fee asked then", async () => {
    const slug = await publishedSlug();
    const who = await volunteer();
    const { id, at } = await selected(who, slug);
    const { applications, fees } = services;

    // Until an Admin has set a fee there is nothing to commit to.
    await expect(applications.commit(who, await at(), "any", links)).resolves.toEqual({
      outcome: "no_fee",
    });
    expect(await rows("SELECT 1 FROM fee_quote")).toHaveLength(0);

    const settingId = await setFee();
    // A different fee from the one shown is refused, and the new one given.
    await expect(
      applications.commit(who, await at(), "00000000-0000-4000-8000-000000000001", links),
    ).resolves.toMatchObject({
      outcome: "fee_changed",
      offer: { feeSettingId: settingId, amountMinor: 10000 },
    });

    const done = await applications.commit(who, await at(), settingId, links);
    expect(done).toMatchObject({
      outcome: "committed",
      application: { status: "committed" },
      quote: { amountMinor: 10000, currency: "GBP", feeSettingId: settingId },
    });

    // Setting another fee afterwards does not reach what was quoted.
    await proceed(fees.set(admin, { ...FEE, amount: "250", currency: "EUR" }), "set");
    const quote = await rows<{ amount_minor: number; currency: string }>(
      "SELECT amount_minor, currency FROM fee_quote",
    );
    expect(quote).toEqual([{ amount_minor: 10000, currency: "GBP" }]);
    await expect(applications.commit(who, await at(), settingId, links)).resolves.toEqual({
      outcome: "locked",
    });
    expect(await rows("SELECT 1 FROM fee_quote")).toHaveLength(1);

    const events = await rows<{ status: string }>(
      `SELECT after->>'status' AS status FROM audit_event
       WHERE entity_type = 'application' AND entity_id = '${id}' ORDER BY at`,
    );
    expect(events.map(({ status }) => status)).toEqual([
      "draft",
      "submitted",
      "selected",
      "committed",
    ]);
  });

  it("is committed to together with its quote, or not at all", async () => {
    const slug = await publishedSlug();
    const who = await volunteer();
    const { id, at } = await selected(who, slug);
    const settingId = await setFee();
    // The page the Volunteer holds is out of date: nothing is quoted from it.
    const stale = { id, recordVersion: (await at()).recordVersion - 1 };
    await expect(services.applications.commit(who, stale, settingId, links)).resolves.toEqual({
      outcome: "stale",
    });
    expect(await rows("SELECT 1 FROM fee_quote")).toHaveLength(0);
    expect(
      await rows<{ status: string }>(`SELECT status FROM application WHERE id = '${id}'`),
    ).toEqual([{ status: "selected" }]);
  });

  it("is read by the Volunteer who made it and the Host of the placement, and by no other", async () => {
    const slug = await publishedSlug();
    const who = await volunteer();
    const other = await volunteer("stranger");
    const { id } = await selected(who, slug);
    const { read } = services.applications;
    await expect(read.mine(who, id)).resolves.toMatchObject({ application: { id } });
    await expect(read.mine(other, id)).resolves.toBeUndefined();
    await expect(read.candidate(host, id)).resolves.toMatchObject({
      application: { id },
      // Selected: how to reach the Volunteer is shared.
      contact: { email: "volunteer@example.test" },
    });
    await expect(read.candidate(otherHost, id)).resolves.toBeUndefined();
    await expect(read.candidate(who, id)).resolves.toBeUndefined();
    await expect(read.forReview(admin, id)).resolves.toMatchObject({ application: { id } });
    await expect(read.forReview(host, id)).resolves.toBeUndefined();
  });
});
