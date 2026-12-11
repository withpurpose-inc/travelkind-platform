// An Admin a test made does not outlast it: every Admin is mailed about each
// placement sent, so one left behind slows the mail of every test after it.
import { query } from "../../../../tools/test-database";
import { expect, test } from "./account";
import { newAdmin } from "./admin";
import { database } from "./shared-state";

// The two tests run one after the other, on one screen size: the second looks at
// what the first left.
test.describe.configure({ mode: "serial" });
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "the Admin is made once");
});

let made: string | undefined;

const rolesOf = (email: string) =>
  query<{ role: string }>(
    database(),
    `SELECT r.role FROM user_role r JOIN "user" u ON u.id = r.user_id
     WHERE u.email = '${email}' ORDER BY r.role`,
  );

test("an Admin is made, with the role of the person's own", async ({ person, mail }) => {
  made = await newAdmin({ person, mail });
  expect((await rolesOf(made)).map(({ role }) => role)).toEqual(["admin", "volunteer"]);
});

test("is no Admin once the test that made them is over, and keeps the person's own role", async () => {
  expect(made).toBeDefined();
  expect((await rolesOf(String(made))).map(({ role }) => role)).toEqual(["volunteer"]);
});
