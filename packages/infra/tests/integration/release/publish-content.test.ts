// The release step that gives a database its starting wording and the form
// versions: as a function, and as the command a release runs (built before the
// tests start).
import { currentForm, currentForms } from "@travelkind/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createTestDatabase,
  migrate,
  query,
  type TestDatabase,
} from "../../../../../tools/test-database";
import { publishContent, startingBlocks } from "../../../src/config/publish-content";
import { failsWithoutADatabase, releaseCommand } from "./release-command";

const publish = releaseCommand("publish-content.js");

let server: TestDatabase;
beforeEach(async () => {
  server = await createTestDatabase();
  await migrate(server.url);
});
afterEach(() => server.drop());

const wording = () =>
  query<{ key: string; body: string }>(
    server.url,
    "SELECT key, body FROM content_block ORDER BY key",
  );
const versions = async () => (await query(server.url, "SELECT id FROM content_history")).length;

const DEFAULTS = startingBlocks().sort((one, two) => one.key.localeCompare(two.key));

describe("publishing the starting wording", () => {
  it("adds every block the database does not hold", async () => {
    await expect(publishContent(server.url)).resolves.toMatchObject({ blocks: DEFAULTS.length });
    expect(await wording()).toEqual(DEFAULTS);
    expect(await versions()).toBe(DEFAULTS.length);
  });

  it("leaves what is written there, and adds only what is missing", async () => {
    const [edited, removed] = DEFAULTS;
    await publishContent(server.url);
    await query(
      server.url,
      `UPDATE content_block SET body = 'Words someone wrote.' WHERE key = '${edited.key}'`,
    );
    await query(server.url, `DELETE FROM content_block WHERE key = '${removed.key}'`);
    await expect(publishContent(server.url)).resolves.toMatchObject({ blocks: 1 });
    expect(await wording()).toEqual([
      { key: edited.key, body: "Words someone wrote." },
      ...DEFAULTS.slice(1),
    ]);
  });
});

const ORGANISATION = currentForm("organisation_details");
// The next version, which asks one section less.
const NEXT = { ...ORGANISATION, version: 2, sections: ORGANISATION.sections.slice(1) };

const forms = () =>
  query<{ key: string; version: number }>(
    server.url,
    "SELECT key, version FROM field_set ORDER BY key, version",
  );

const V1 = { key: "organisation_details", version: 1 };
const V2 = { key: "organisation_details", version: 2 };
// Every form the app has, at its current version, as a release names them and as
// the database lists them (by key).
const CURRENT = currentForms();
const NAMED = CURRENT.map(({ key, version }) => `${key} ${version}`).join(", ");
const BY_KEY = [...CURRENT].sort((one, two) => one.key.localeCompare(two.key));
const STORED = BY_KEY.map(({ key, version }) => ({ key, version }));
// The versions here are one form's: this publishes only its first.
const publishFirst = () => publishContent(server.url, [ORGANISATION]);

describe("publishing the forms", () => {
  it("keeps the current version of each, once", async () => {
    await expect(publishContent(server.url)).resolves.toMatchObject({
      forms: CURRENT.map(({ key, version }) => `${key} ${version}`),
    });
    await expect(publishContent(server.url)).resolves.toMatchObject({ forms: [] });
    expect(await forms()).toEqual(STORED);
    const stored = await query<{ definition: object }>(
      server.url,
      "SELECT definition FROM field_set ORDER BY key",
    );
    expect(stored.map(({ definition }) => definition)).toEqual(BY_KEY);
  });

  it("adds a new version beside the old", async () => {
    await publishFirst();
    await expect(publishContent(server.url, [NEXT])).resolves.toMatchObject({
      forms: ["organisation_details 2"],
    });
    expect(await forms()).toEqual([V1, V2]);
  });

  it("takes a rollback to an earlier build, which finds its version there", async () => {
    await publishFirst();
    await publishContent(server.url, [NEXT]);
    await expect(publishFirst()).resolves.toMatchObject({ forms: [] });
    expect(await forms()).toEqual([V1, V2]);
  });

  const [first] = ORGANISATION.sections;
  const [name, ...rest] = first.fields;
  const retyped = { ...name, type: "long_text" as const };

  it.each([
    [
      "a version published with other content",
      [{ ...ORGANISATION, sections: NEXT.sections }],
      "published already with other content",
    ],
    [
      "a retired key coming back",
      [{ ...ORGANISATION, version: 3 }],
      "was retired and can't come back",
    ],
    [
      "a field of another type",
      [{ ...NEXT, version: 3, sections: [{ ...first, key: "new", fields: [retyped, ...rest] }] }],
      "has changed its type",
    ],
    ["an older version never published", [{ ...NEXT, version: 0 }], "older than version 2"],
  ])("refuses %s, and publishes nothing", async (_, refused, reason) => {
    await publishFirst();
    await publishContent(server.url, [NEXT]);
    await query(server.url, "DELETE FROM content_block");
    await expect(publishContent(server.url, refused)).rejects.toThrow(reason);
    expect(await forms()).toEqual([V1, V2]);
    // Nor any of the wording it was to add with them.
    expect(await wording()).toEqual([]);
  });

  it("lets one of two releases with different content for a version through", async () => {
    const other = { ...ORGANISATION, sections: NEXT.sections };
    const outcomes = await Promise.allSettled([
      publishContent(server.url, [ORGANISATION]),
      publishContent(server.url, [other]),
    ]);
    expect(outcomes.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    const refused = outcomes.find((outcome) => outcome.status === "rejected");
    expect(String(refused?.reason)).toContain("published already with other content");
    expect(await forms()).toEqual([V1]);
  });
});

describe("the publish command", () => {
  it("publishes, and says how much it added", async () => {
    await expect(publish(server.url)).resolves.toMatchObject({
      stdout: [
        `The wording is in place (${DEFAULTS.length} added).`,
        `The forms are in place (new: ${NAMED}).`,
        "Organisations are up to date (status changed: 0).",
        "Published placements can be searched (0 listed).\n",
      ].join("\n"),
    });
    await expect(publish(server.url)).resolves.toMatchObject({
      stdout: [
        "The wording is in place (0 added).",
        "The forms are in place (new: none).",
        "Organisations are up to date (status changed: 0).",
        "Published placements can be searched (0 listed).\n",
      ].join("\n"),
    });
    expect(await wording()).toEqual(DEFAULTS);
  });

  it("succeeds in both of two releases started at once", async () => {
    await Promise.all([publish(server.url), publish(server.url)]);
    expect(await wording()).toEqual(DEFAULTS);
    expect(await versions()).toBe(DEFAULTS.length);
    expect(await forms()).toEqual(STORED);
  });

  it("fails, saying why, when a published version has other content", async () => {
    await publish(server.url);
    await query(server.url, "UPDATE field_set SET definition = definition || '{\"sections\": []}'");
    await expect(publish(server.url)).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("published already with other content: raise the version"),
    });
  });

  failsWithoutADatabase(publish, () => server.url);
});
