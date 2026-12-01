// What a release works out again for organisations that have not signed
// (docs/03 §4).
import { describe, expect, it } from "vitest";
import { currentForms, recomputeStatuses, type Form, type Organisation } from "../../src";
import { form as another } from "../content/made-up-form";
import { COMPLETE, FORM, idOf, inMemory, organisation } from "./memory";

const stored = (number: number, changes: Partial<Organisation>) =>
  organisation({ id: idOf(number), version: 3, detailsFormVersion: 1, ...changes });

// Saved as ready, and no longer complete: and the other way round.
const FALLS_BACK = stored(1, { status: "ready_to_sign", details: { name: "Made-up Trust" } });
const BECOMES_READY = stored(2, { status: "draft", details: COMPLETE });
const STAYS_DRAFT = stored(3, { status: "draft" });
const STAYS_READY = stored(4, { status: "ready_to_sign", details: COMPLETE });
const ACTIVE = stored(5, { status: "active", activatedAt: new Date("2026-12-01") });
const ALL = [FALLS_BACK, BECOMES_READY, STAYS_DRAFT, STAYS_READY, ACTIVE];

async function release(forms: ReadonlyArray<Form>, ...held: Organisation[]) {
  const memory = inMemory(...held);
  const changed = await memory.transaction.run((context) =>
    recomputeStatuses(memory, context, forms),
  );
  return { ...memory, changed };
}

describe("a release", () => {
  it("changes only the statuses that no longer hold", async () => {
    const { changed, saved } = await release([another, FORM], ...ALL);
    expect(changed).toBe(2);
    expect([...saved.values()]).toEqual([
      { ...FALLS_BACK, status: "draft", version: 4 },
      { ...BECOMES_READY, status: "ready_to_sign", version: 4 },
      STAYS_DRAFT,
      STAYS_READY,
      ACTIVE,
    ]);
  });

  it("records each change as the system's", async () => {
    const { events } = await release([FORM], ...ALL);
    const record = (entityId: string, from: string, to: string) => ({
      actorRole: "system",
      action: "organisation.status_changed",
      entityType: "organisation",
      entityId,
      before: { status: from },
      after: { status: to },
    });
    expect(events).toStrictEqual([
      record(FALLS_BACK.id, "ready_to_sign", "draft"),
      record(BECOMES_READY.id, "draft", "ready_to_sign"),
    ]);
  });

  it("changes nothing the second time", async () => {
    const first = await release([FORM], ...ALL);
    const second = await release([FORM], ...first.saved.values());
    expect(second.changed).toBe(0);
    expect(second.events).toEqual([]);
  });

  it("goes by the organisation form among those released", async () => {
    // The app's own form requires more than these answers give.
    const { changed, saved } = await release(currentForms(), STAYS_READY);
    expect(changed).toBe(1);
    expect(saved.get(STAYS_READY.id)).toMatchObject({ status: "draft" });
  });

  it("leaves organisations alone when their form is not released", async () => {
    const { changed, calls } = await release([another], ...ALL);
    expect(changed).toBe(0);
    expect(calls).toEqual([]);
  });
});
