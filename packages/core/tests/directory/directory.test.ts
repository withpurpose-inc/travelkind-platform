// What Admin reads of the organisations and of the messages.
import { describe, expect, it } from "vitest";
import {
  currentForm,
  notificationLog,
  organisationDirectory,
  PAGE_SIZE,
  pageNumberOf,
  retiredAnswers,
  type Actor,
  type LoggedNotification,
} from "../../src";
import { actor, ADMIN, HOST, idOf, inMemory, organisation } from "../organisation/memory";
import { agreementsMemory } from "../organisation/signing-memory";

const forms = (published: ReturnType<typeof currentForm>[]) => ({
  lockPublishing: async () => undefined,
  published: async () => published,
  add: async () => undefined,
});

// The form as Hosts see it, here as it is in code.
const wording = { form: async (key: "organisation_details") => currentForm(key) };

function setUp(held = [organisation({ details: { organisation_name: "Trust" } })]) {
  const memory = inMemory(...held);
  const { agreements, signed } = agreementsMemory();
  signed.push({
    organisationId: idOf(1),
    conditionsVersionId: "c1",
    signatoryName: "A. Person",
    signedByUserId: HOST.userId,
    details: {},
    detailsFormVersion: 1,
  });
  const form = currentForm("organisation_details");
  return organisationDirectory({ ...memory, agreements, forms: forms([form]), wording });
}

const NOT_ADMIN: [string, Actor | undefined][] = [
  ["nobody", undefined],
  ["a Host", HOST],
  ["a Volunteer", actor("v", "volunteer")],
  ["an Admin whose address is not shown to be theirs", { ...ADMIN, emailVerified: false }],
];

describe("the organisations Admin reads", () => {
  it("are listed newest first, a page at a time, with whether another page follows", async () => {
    const many = Array.from({ length: PAGE_SIZE + 3 }, (_, at) =>
      organisation({ id: idOf(at + 1), memberIds: [] }),
    );
    const { list } = setUp(many);
    const first = await list(ADMIN, 1);
    expect(first).toMatchObject({ page: 1, hasMore: true });
    expect(first?.items).toHaveLength(PAGE_SIZE);
    expect(first?.items[0].id).toBe(idOf(PAGE_SIZE + 3));
    const second = await list(ADMIN, 2);
    expect(second).toMatchObject({ page: 2, hasMore: false });
    expect(second?.items).toHaveLength(3);
    expect((await list(ADMIN, 9))?.items).toEqual([]);
  });

  it("have no further page when they fill this one exactly", async () => {
    const exact = Array.from({ length: PAGE_SIZE }, (_, at) =>
      organisation({ id: idOf(at + 1), memberIds: [] }),
    );
    expect(await setUp(exact).list(ADMIN, 1)).toMatchObject({ hasMore: false });
  });

  it.each(NOT_ADMIN)("are nothing to %s", async (_, who) => {
    const { list, detail } = setUp();
    await expect(list(who, 1)).resolves.toBeUndefined();
    await expect(detail(who, idOf(1))).resolves.toBeUndefined();
  });

  it("are not looked up by an ID that is no ID: the data store would refuse it", async () => {
    const memory = inMemory(organisation());
    const asked: string[] = [];
    const organisations = {
      ...memory.organisations,
      find: async (...given: Parameters<typeof memory.organisations.find>) => {
        asked.push(given[2]);
        return memory.organisations.find(...given);
      },
    };
    const { agreements } = agreementsMemory();
    const { detail } = organisationDirectory({
      ...memory,
      organisations,
      agreements,
      forms: forms([]),
      wording,
    });
    await expect(detail(ADMIN, "not an id")).resolves.toBeUndefined();
    expect(asked).toEqual([]);
    await detail(ADMIN, idOf(1));
    expect(asked).toEqual([idOf(1)]);
  });

  it("are read with the form as Hosts see it, the wording Admin set included", async () => {
    const set = { ...currentForm("organisation_details"), version: 77 };
    const memory = inMemory(organisation());
    const { agreements } = agreementsMemory();
    const { detail } = organisationDirectory({
      ...memory,
      agreements,
      forms: forms([]),
      wording: { form: async () => set },
    });
    expect((await detail(ADMIN, idOf(1)))?.form).toBe(set);
  });

  it("are read one by one, with the signature and the form they are drawn from", async () => {
    const { detail } = setUp();
    const found = await detail(ADMIN, idOf(1));
    expect(found).toMatchObject({
      organisation: { id: idOf(1) },
      agreement: { signatoryName: "A. Person" },
      form: { key: "organisation_details" },
      retired: [],
    });
  });

  it.each(["", "not an id", idOf(9), "00000000-0000-4000-8000-00000000000g"])(
    "are nothing for %j",
    async (id) => {
      await expect(setUp().detail(ADMIN, id)).resolves.toBeUndefined();
    },
  );
});

describe("answers to questions no longer asked", () => {
  const current = currentForm("organisation_details");
  const older = {
    ...current,
    version: 0,
    sections: [
      {
        ...current.sections[0],
        fields: [
          ...current.sections[0].fields,
          {
            key: "income_band",
            type: "short_text" as const,
            visibility: "host_private" as const,
            locked: false,
            wording: { label: "Income band" },
          },
        ],
      },
    ],
  };
  const newer = {
    ...older,
    version: 0.5,
    sections: [
      {
        ...older.sections[0],
        fields: [
          ...older.sections[0].fields.slice(0, -1),
          { ...older.sections[0].fields.at(-1)!, wording: { label: "Income" } },
        ],
      },
    ],
  };

  it("are shown with the label of the last version that asked", () => {
    const answers = { organisation_name: "Trust", income_band: "A lot" };
    expect(retiredAnswers(answers, current, [older, newer, current])).toEqual([
      { key: "income_band", type: "short_text", label: "Income", answer: "A lot" },
    ]);
  });

  it("are left out when no version is known to have asked, and when asked still", () => {
    expect(
      retiredAnswers({ strange: "x", organisation_name: "Trust" }, current, [current]),
    ).toEqual([]);
  });

  it("carry what the question offered, for an answer that was a choice", () => {
    const options = [{ key: "low", label: "Low" }];
    const asked = {
      ...older,
      sections: [
        {
          ...older.sections[0],
          fields: [{ ...older.sections[0].fields.at(-1)!, type: "choice" as const, options }],
        },
      ],
    };
    expect(retiredAnswers({ income_band: "low" }, current, [asked])).toMatchObject([
      { type: "choice", answer: "low", options },
    ]);
  });

  it("take a name every object has as no answer", () => {
    expect(retiredAnswers({}, current, [older])).toEqual([]);
  });
});

describe("the organisations the IDs name", () => {
  const held = [1, 2, 3].map((at) =>
    organisation({ id: idOf(at), memberIds: [], status: "draft" }),
  );

  it("are read for an Admin, once each, and nothing is made of an ID that names none", async () => {
    const found = await setUp(held).named(ADMIN, [idOf(1), idOf(3), idOf(1), idOf(9)]);
    expect(found?.map(({ id }) => id)).toEqual([idOf(1), idOf(3)]);
  });

  it("are none when none is asked for", async () => {
    await expect(setUp(held).named(ADMIN, [])).resolves.toEqual([]);
  });

  it.each(NOT_ADMIN)("are nothing to %s", async (_, who) => {
    await expect(setUp(held).named(who, [idOf(1)])).resolves.toBeUndefined();
  });
});

describe("how many organisations Admin is told of", () => {
  const held = (["draft", "draft", "active"] as const).map((status, at) =>
    organisation({ id: idOf(at + 1), memberIds: [], status }),
  );

  it("counts each status, those with none among them", async () => {
    await expect(setUp(held).counts(ADMIN)).resolves.toEqual({
      draft: 2,
      ready_to_sign: 0,
      active: 1,
    });
  });

  it.each(NOT_ADMIN)("is nothing to %s", async (_, who) => {
    await expect(setUp(held).counts(who)).resolves.toBeUndefined();
  });
});

describe("the log of messages", () => {
  const row = (id: string, error?: string): LoggedNotification => ({
    id,
    eventType: "account.code_requested",
    role: "volunteer",
    purpose: "action",
    status: "failed",
    createdAt: new Date("2030-01-01T00:00:00Z"),
    error,
  });
  const read = (rows: LoggedNotification[]) => {
    const memory = inMemory();
    const asked: unknown[] = [];
    const notifications = {
      listPage: async (_: unknown, range: unknown) => (asked.push(range), rows),
    };
    return { asked, log: notificationLog({ ...memory, notifications }) };
  };

  it("is read a page at a time, with a row more asked for to tell whether another follows", async () => {
    const rows = Array.from({ length: PAGE_SIZE + 1 }, (_, at) => row(`n${at}`));
    const { log, asked } = read(rows);
    const page = await log(ADMIN, 3);
    expect(asked).toEqual([{ limit: PAGE_SIZE + 1, offset: 2 * PAGE_SIZE }]);
    expect(page).toMatchObject({ page: 3, hasMore: true });
    expect(page?.items).toHaveLength(PAGE_SIZE);
  });

  it("takes what the provider said of an address or a link out of the error", async () => {
    const { log } = read([
      row("n1", "550 no mailbox for kate@example.test at https://x.test/a?token=abc"),
      row("n2"),
    ]);
    const [first, second] = (await log(ADMIN, 1))!.items;
    expect(first.error).not.toMatch(/kate@|token=abc/);
    expect(first.error).toContain("550 no mailbox");
    expect(second.error).toBeUndefined();
  });

  it.each(NOT_ADMIN)("is nothing to %s", async (_, who) => {
    const { log, asked } = read([row("n1")]);
    await expect(log(who, 1)).resolves.toBeUndefined();
    expect(asked).toEqual([]);
  });
});

describe("the page an address asks for", () => {
  it.each([
    ["3", 3],
    ["1", 1],
    [undefined, 1],
    ["", 1],
    ["0", 1],
    ["-2", 1],
    ["2.5", 1],
    ["abc", 1],
    ["99999999", 1],
  ])("is %j: page %i", (asked, page) => {
    expect(pageNumberOf(asked)).toBe(page);
  });
});
