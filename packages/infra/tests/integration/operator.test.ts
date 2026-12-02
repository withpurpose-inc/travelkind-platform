// The commands an operator gives, on a database as a release leaves it (docs/02,
// ADR-03).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "../../../../tools/test-app";
import { otherConnections, query } from "../../../../tools/test-database";
import { runOperatorCommand } from "../../src/config/operator-command";
import { createServices, loadConfig, type Services } from "../../src";
import { cookiesOf, keep } from "../contracts/auth-provider/subject";
import { authenticatorCode } from "../../../../tools/authenticator";

const ADDRESS = "first@example.test";

let app: Awaited<ReturnType<typeof createTestApp>>;
let services: Services | undefined;
// For what a test does itself, apart from the command it tries.
const open = () => (services ??= createServices(loadConfig(app.env), { report: () => {} }));
const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
const said = vi.spyOn(console, "log").mockImplementation(() => {});

beforeEach(async () => {
  said.mockClear();
  stderr.mockClear();
  process.exitCode = undefined;
  app = await createTestApp();
  for (const [name, value] of Object.entries(app.env)) vi.stubEnv(name, value);
  services = undefined;
});
afterEach(async () => {
  vi.unstubAllEnvs();
  process.exitCode = undefined;
  await services?.close();
  await app.drop();
});

const events = () =>
  query<{ action: string; actor_role: string; entity_type: string }>(
    app.url,
    "SELECT action, actor_role, entity_type FROM audit_event ORDER BY at",
  );
const roles = () =>
  query<{ email: string; role: string }>(
    app.url,
    'SELECT u.email, r.role FROM "user" u JOIN user_role r ON r.user_id = u.id ORDER BY u.email',
  );

const makeFirstAdmin = (...given: string[]) =>
  runOperatorCommand(
    {
      usage: "make it",
      act: (open, address) => open.operator.makeFirstAdmin(address),
      says: {
        made: { text: "made", done: true },
        exists: { text: "exists", done: false },
        invalid: { text: "invalid", done: false },
      },
    },
    given,
  );

describe("making the first Admin", () => {
  it("saves them as an Admin, says so, and records it", async () => {
    await makeFirstAdmin(ADDRESS);
    expect(said).toHaveBeenCalledExactlyOnceWith("made");
    expect(process.exitCode).toBeUndefined();
    expect(await roles()).toEqual([{ email: ADDRESS, role: "admin" }]);
    expect(await events()).toEqual([
      { action: "user.first_admin_made", actor_role: "system", entity_type: "user" },
    ]);
  });

  it("is refused, and changes nothing, once there is an Admin", async () => {
    await makeFirstAdmin(ADDRESS);
    await makeFirstAdmin("second@example.test");
    expect(said).toHaveBeenLastCalledWith("exists");
    expect(process.exitCode).toBe(1);
    expect(await roles()).toEqual([{ email: ADDRESS, role: "admin" }]);
    expect(await events()).toHaveLength(1);
  });

  it("is refused for what is no address", async () => {
    await makeFirstAdmin("not an address");
    expect(said).toHaveBeenCalledExactlyOnceWith("invalid");
    expect(process.exitCode).toBe(1);
    expect(await roles()).toEqual([]);
  });

  it.each([[[]], [["one@example.test", "two@example.test"]]])(
    "wants one address, not %j",
    async (given) => {
      await expect(makeFirstAdmin(...given)).rejects.toThrow("Give one address: make it");
      expect(said).not.toHaveBeenCalled();
      expect(await roles()).toEqual([]);
    },
  );

  it("fails, and says nothing of what it was given, when it can't do it", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://nobody:secret@127.0.0.1:1/absent");
    await makeFirstAdmin(ADDRESS);
    expect(process.exitCode).toBe(1);
    expect(said).not.toHaveBeenCalled();
    const logged = stderr.mock.calls.map(([line]) => String(line)).join("");
    expect(logged).toContain('"level":"error"');
    expect(logged).not.toContain("secret");
  });

  it("lets go of the database when it is done", async () => {
    await makeFirstAdmin(ADDRESS);
    expect(await otherConnections(app.url)).toEqual([]);
  });
});

// A person who has set a second step up, and a sign-in of theirs.
async function admin(address: string) {
  const { auth } = open();
  await open().operator.makeFirstAdmin(address);
  await auth.addAccount(address);
  const attempt = await auth.signIn(address, String(await auth.newCode(address)));
  const held = keep({}, cookiesOf(attempt));
  const setup = await auth.startSecondStep(held);
  const cookies = await auth.confirmSecondStep(held, authenticatorCode(setup?.setupUri ?? ""));
  expect(cookies).toBeDefined();
  return keep(held, cookies);
}

describe("resetting a second step", () => {
  const reset = (address: string) => open().operator.resetSecondStep(address);

  it("takes it away, ends their sign-ins, and records it", async () => {
    const held = await admin(ADDRESS);
    await expect(reset(ADDRESS)).resolves.toEqual({ outcome: "reset" });
    expect(await open().auth.session(held)).toBeUndefined();
    const { auth } = open();
    const attempt = await auth.signIn(ADDRESS, String(await auth.newCode(ADDRESS)));
    expect(attempt.outcome).toBe("signed-in");
    expect((await events()).map(({ action }) => action)).toEqual([
      "user.first_admin_made",
      "user.second_step_reset",
    ]);
  });

  it("finds nothing to take away a second time, or from someone with none", async () => {
    await admin(ADDRESS);
    await reset(ADDRESS);
    await expect(reset(ADDRESS)).resolves.toEqual({ outcome: "none" });
    await expect(reset("nobody@example.test")).resolves.toEqual({ outcome: "unknown" });
    await expect(reset("nonsense")).resolves.toEqual({ outcome: "invalid" });
    expect(await events()).toHaveLength(2);
  });
});
