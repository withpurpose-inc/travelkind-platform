// Saving the organisation form (docs/03 §1, §4).
import { describe, expect, it } from "vitest";
import {
  currentForm,
  saveDetails,
  StaleWriteError,
  type Actor,
  type DetailsSubmission,
  type Organisation,
} from "../../src";
import { actor, ADMIN, COMPLETE, FORM, HOST, inMemory, organisation, VOLUNTEER } from "./memory";

const ENTRIES = { name: " Made-up Trust ", agreed: "on", constructor: "A builder" };

const sent = (changes: Partial<DetailsSubmission> = {}): DetailsSubmission => ({
  version: FORM.version,
  sections: ["first", "second"],
  entries: ENTRIES,
  ...changes,
});

function setUp(...held: Organisation[]) {
  const memory = inMemory(...held);
  const save = saveDetails({ ...memory, form: FORM });
  return { ...memory, save };
}

const READY = organisation({ status: "ready_to_sign", details: COMPLETE, version: 4 });

describe("the first save", () => {
  it("makes the organisation, with the person as its member", async () => {
    const { save, saved } = setUp();
    const result = await save(HOST, sent());
    const [made] = saved.values();
    expect(result).toEqual({ outcome: "saved", organisation: made });
    expect(made).toMatchObject({
      status: "ready_to_sign",
      details: COMPLETE,
      detailsFormVersion: FORM.version,
      memberIds: [HOST.userId],
    });
  });

  it("makes a draft of what is not complete yet, even of nothing", async () => {
    const { save, saved } = setUp();
    await save(HOST, sent({ entries: {} }));
    expect([...saved.values()]).toMatchObject([{ status: "draft", details: {} }]);
  });

  it("takes the person's lock before looking for their organisation", async () => {
    const { save, calls } = setUp();
    await save(HOST, sent());
    expect(calls).toEqual(["lock host", "of host"]);
  });

  it("records that it was made, with its status and no answer", async () => {
    const { save, events, saved } = setUp();
    await save(HOST, sent());
    const [made] = saved.values();
    expect(events).toStrictEqual([
      {
        actorRole: "host_member",
        actorUserId: HOST.userId,
        action: "organisation.created",
        entityType: "organisation",
        entityId: made.id,
        before: undefined,
        after: { status: "ready_to_sign" },
      },
    ]);
  });

  it("is stale when another first save made the organisation meanwhile", async () => {
    const { save, saved, events } = setUp(READY);
    await expect(save(HOST, sent())).resolves.toEqual({ outcome: "stale" });
    expect([...saved.values()]).toEqual([READY]);
    expect(events).toEqual([]);
  });

  it("makes nothing of an answer a field refuses", async () => {
    const { save, saved, events } = setUp();
    const entries = { ...ENTRIES, site: "no address" };
    await expect(save(HOST, sent({ entries }))).resolves.toEqual({
      outcome: "refused",
      findings: [{ key: "site", problem: "not_a_web_address" }],
    });
    expect(saved.size).toBe(0);
    expect(events).toEqual([]);
  });

  it("uses the app's form when given no other", async () => {
    const memory = inMemory();
    const { version, sections } = currentForm("organisation_details");
    const keys = sections.map(({ key }) => key);
    const entries = { organisation_name: "Made-up Trust" };
    await saveDetails(memory)(HOST, { version, sections: keys, entries });
    expect([...memory.saved.values()]).toMatchObject([
      { status: "draft", details: entries, detailsFormVersion: version },
    ]);
  });
});

describe("a later save", () => {
  const edit = (changes: Partial<DetailsSubmission> = {}) =>
    sent({ organisationVersion: READY.version, ...changes });

  it("changes the sections sent, and keeps the others", async () => {
    const { save, saved } = setUp(READY);
    await save(HOST, edit({ sections: ["second"], entries: { constructor: "Another" } }));
    expect([...saved.values()]).toMatchObject([
      { version: 5, details: { ...COMPLETE, constructor: "Another" } },
    ]);
  });

  it("records a change of status, from what to what", async () => {
    const { save, events } = setUp(READY);
    await save(HOST, edit({ entries: {} }));
    expect(events).toMatchObject([
      {
        action: "organisation.status_changed",
        before: { status: "ready_to_sign" },
        after: { status: "draft" },
      },
    ]);
  });

  it("records nothing when the status stays", async () => {
    const { save, events, saved } = setUp(READY);
    await expect(save(HOST, edit())).resolves.toMatchObject({ outcome: "saved" });
    expect([...saved.values()]).toMatchObject([{ version: 5 }]);
    expect(events).toEqual([]);
  });

  it.each([
    ["an older version", READY.version - 1],
    ["no version, as before the first save", undefined],
  ])("is stale when it was filled in on %s", async (_, organisationVersion) => {
    const { save, saved } = setUp(READY);
    // Stale is said first: what was refused may be fine against what is there now.
    const entries = { site: "no address" };
    const result = await save(HOST, edit({ organisationVersion, entries }));
    expect(result).toEqual({ outcome: "stale" });
    expect([...saved.values()]).toEqual([READY]);
  });

  it("says the form has changed, before it says the organisation has", async () => {
    const { save, saved } = setUp(READY);
    const result = await save(HOST, edit({ version: FORM.version - 1, organisationVersion: 1 }));
    expect(result).toEqual({ outcome: "other_version" });
    expect([...saved.values()]).toEqual([READY]);
  });

  const failing = (error: Error) => {
    const memory = setUp(READY);
    const organisations = {
      ...memory.organisations,
      save: () => Promise.reject(error),
    };
    return saveDetails({ ...memory, organisations, form: FORM });
  };

  it("is stale when the organisation changes between being read and written", async () => {
    await expect(failing(new StaleWriteError())(HOST, edit())).resolves.toEqual({
      outcome: "stale",
    });
  });

  it("fails as the write fails otherwise", async () => {
    await expect(failing(new Error("no database"))(HOST, edit())).rejects.toThrow("no database");
  });

  const ACTIVE = organisation({
    status: "active",
    details: COMPLETE,
    activatedAt: new Date("2026-12-01"),
    version: 4,
  });

  it("keeps an active organisation active", async () => {
    const { save, events } = setUp(ACTIVE);
    const result = await save(HOST, edit({ entries: { ...ENTRIES, name: "Renamed" } }));
    expect(result).toMatchObject({
      organisation: { status: "active", activatedAt: ACTIVE.activatedAt },
    });
    expect(events).toEqual([]);
  });

  it("lets an active organisation empty nothing signing requires", async () => {
    const { save, saved } = setUp(ACTIVE);
    const result = await save(HOST, edit({ entries: { ...ENTRIES, name: "" } }));
    expect(result).toEqual({
      outcome: "refused",
      findings: [{ key: "name", problem: "required" }],
    });
    expect([...saved.values()]).toEqual([ACTIVE]);
  });
});

describe("saving", () => {
  const OTHERS: ReadonlyArray<readonly [string, Actor | undefined]> = [
    ["nobody signed in", undefined],
    ["a Volunteer", VOLUNTEER],
    ["an Admin", ADMIN],
    ["a Host member whose address is not verified", { ...HOST, emailVerified: false }],
    ["a member no longer a Host member", actor(HOST.userId, "volunteer")],
  ];

  describe.each(OTHERS)("by %s", (_, who) => {
    it.each([
      ["a first save", []],
      ["a change", [READY]],
    ])("is denied %s, and writes nothing", async (__, held) => {
      const { save, saved, events } = setUp(...held);
      const organisationVersion = held[0]?.version;
      const result = await save(who, sent({ organisationVersion, entries: {} }));
      expect(result).toEqual({ outcome: "denied" });
      expect([...saved.values()]).toEqual(held);
      expect(events).toEqual([]);
    });
  });
});

describe("telling that the details are complete", () => {
  const LINK = "https://app.example.test/host/organisation/review";
  const setUpTold = (...held: Organisation[]) => {
    const memory = inMemory(...held);
    const told: unknown[][] = [];
    const onCompleted = async (...given: unknown[]) => void told.push(given.slice(1));
    return { ...memory, told, save: saveDetails({ ...memory, form: FORM, onCompleted }) };
  };

  it("is done when a first save is complete, with the person and the organisation", async () => {
    const { save, told, saved } = setUpTold();
    await save(HOST, sent(), LINK);
    const [made] = saved.values();
    expect(told).toEqual([[HOST, made, LINK]]);
  });

  it("is done when a draft becomes complete", async () => {
    const draft = organisation({ details: {}, version: 2 });
    const { save, told } = setUpTold(draft);
    await save(HOST, sent({ organisationVersion: 2 }), LINK);
    expect(told).toHaveLength(1);
  });

  it.each([
    ["nothing is complete", sent({ entries: {} }), organisation()],
    [
      "it was ready already",
      sent({ organisationVersion: 4 }),
      organisation({ status: "ready_to_sign", details: COMPLETE, version: 4 }),
    ],
    [
      "it is active",
      sent({ organisationVersion: 4 }),
      organisation({ status: "active", details: COMPLETE, version: 4 }),
    ],
  ])("is not done when %s", async (_, submission, held) => {
    const { save, told } = setUpTold(held);
    await save(HOST, { ...submission, organisationVersion: held.version }, LINK);
    expect(told).toEqual([]);
  });

  it("is not done without an address to put in it, or when the save is refused", async () => {
    const { save, told } = setUpTold();
    await save(HOST, sent());
    await save(HOST, sent({ entries: { name: "x".repeat(10_000) } }), LINK);
    expect(told).toEqual([]);
  });
});
