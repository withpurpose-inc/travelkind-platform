// The release step that gives a database its starting wording: as a function, and
// as the command a release runs (built before the tests start).
import { defaultEmailBlocks } from "@travelkind/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createTestDatabase,
  migrate,
  query,
  type TestDatabase,
} from "../../../../../tools/test-database";
import { publishContent } from "../../../src/config/publish-content";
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

const DEFAULTS = [...defaultEmailBlocks()].sort((one, two) => one.key.localeCompare(two.key));

describe("publishing the starting wording", () => {
  it("adds every block the database does not hold", async () => {
    await expect(publishContent(server.url)).resolves.toBe(DEFAULTS.length);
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
    await expect(publishContent(server.url)).resolves.toBe(1);
    expect(await wording()).toEqual([
      { key: edited.key, body: "Words someone wrote." },
      ...DEFAULTS.slice(1),
    ]);
  });
});

describe("the publish command", () => {
  it("publishes, and says how much it added", async () => {
    await expect(publish(server.url)).resolves.toMatchObject({
      stdout: expect.stringContaining(`The wording is in place (${DEFAULTS.length} added).`),
    });
    await expect(publish(server.url)).resolves.toMatchObject({
      stdout: expect.stringContaining("(0 added)"),
    });
    expect(await wording()).toEqual(DEFAULTS);
  });

  it("succeeds in both of two releases started at once", async () => {
    await Promise.all([publish(server.url), publish(server.url)]);
    expect(await wording()).toEqual(DEFAULTS);
    expect(await versions()).toBe(DEFAULTS.length);
  });

  failsWithoutADatabase(publish, () => server.url);
});
