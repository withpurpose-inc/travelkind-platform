// For the browser tests of what every test shares, such as the current
// conditions or the wording: the file's tests run one at a time, on one screen
// size, so that no other copy of them changes it meanwhile.
import { query } from "../../../../tools/test-database";
import { test } from "./account";

export function runAlone(what: string): void {
  test.describe.configure({ mode: "serial" });
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", `${what} is shared by every test`);
  });
}

// The database the browser tests run against.
export const database = () => process.env.E2E_DATABASE_URL!;

// Empties a table whose rows are never removed, past the trigger that guards it:
// the tests' own rows are taken out of it when the test is done.
export const emptied = (table: string, guard: string) =>
  query(
    database(),
    `ALTER TABLE ${table} DISABLE TRIGGER ${guard};
     DELETE FROM ${table};
     ALTER TABLE ${table} ENABLE TRIGGER ${guard};`,
  );
