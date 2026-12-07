// What the account the app signs in with may do in the stack's database, and what
// it may not (docs/02 §4). Part of the stack test, which starts the stack.
import { describe, expect, it } from "vitest";
import type { composeStack } from "../../../../tools/stack";

type Stack = ReturnType<typeof composeStack>;

// How the web server and the worker sign in (compose.yaml), to the database as it
// is reached from where the command runs.
const appAddress = (host: string) =>
  `postgresql://travelkind_app:travelkind_app@${host}:5432/travelkind`;

// Runs SQL as the account the web server and the worker sign in with.
export const signedInAsTheApp = (stack: Stack) => (sql: string) =>
  stack.exec(
    "postgres",
    "psql",
    appAddress("127.0.0.1"),
    "--set=ON_ERROR_STOP=1",
    "--tuples-only",
    "--no-align",
    `--command=${sql}`,
  );

export function describeTheAccount(stack: Stack) {
  const asTheApp = signedInAsTheApp(stack);

  describe("the account the app signs in with", () => {
    it.each([
      ["ALTER TABLE audit_event DISABLE TRIGGER ALL", "must be owner"],
      ["DROP TABLE notification", "must be owner"],
      ["ALTER TABLE notification ADD COLUMN extra text", "must be owner"],
      ["TRUNCATE notification", "permission denied"],
      ["CREATE TABLE extra (id int)", "permission denied for schema public"],
      ["DROP SCHEMA pgboss CASCADE", "must be owner"],
      // What the release step notes of itself is not the app's to read or rewrite.
      ["DELETE FROM drizzle.__drizzle_migrations", "permission denied for schema drizzle"],
      // Would let it write past the triggers.
      ["SET session_replication_role = replica", "permission denied to set parameter"],
      ["DELETE FROM audit_event", "rows of audit_event are never changed or removed"],
      ["UPDATE audit_event SET action = 'other'", "rows of audit_event are never changed"],
    ])("can't do this: %s", async (sql, refusal) => {
      await expect(asTheApp(sql)).rejects.toMatchObject({
        stderr: expect.stringContaining(refusal),
      });
    });

    const releaseGiven = (settings: Readonly<Record<string, string>>) =>
      stack.compose(
        ...["run", "--rm", "--no-deps"],
        ...Object.entries(settings).flatMap(([name, value]) => ["--env", `${name}=${value}`]),
        ...["release", "sh", "release.sh"],
      );

    it("can't make the release step", async () => {
      await expect(releaseGiven({ DATABASE_URL: appAddress("postgres") })).rejects.toMatchObject({
        stderr: expect.stringContaining("permission denied"),
      });
    });

    it("is not what the release step signs in with, when it is told the owner", async () => {
      const released = releaseGiven({
        DATABASE_URL: appAddress("postgres"),
        OWNER_DATABASE_URL: "postgresql://travelkind:travelkind@postgres:5432/travelkind",
      });
      await expect(released).resolves.toMatchObject({
        stdout: expect.stringContaining("The app's database account is in place."),
      });
    });

    it("gives the app every table of its own, and the job queue's", async () => {
      // One right at a time: asked together, holding any one of them would do.
      const { stdout } = await asTheApp(
        `SELECT schemaname || '.' || tablename || ' ' || needed FROM pg_tables
         CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE']) AS needed
         WHERE schemaname IN ('public', 'pgboss')
           AND NOT has_table_privilege(format('%I.%I', schemaname, tablename), needed)`,
      );
      expect(stdout.trim()).toBe("");
      const { stdout: found } = await asTheApp(
        "SELECT count(*) > 8 FROM pg_tables WHERE schemaname IN ('public', 'pgboss')",
      );
      expect(found.trim()).toBe("t");
    });
  });
}
