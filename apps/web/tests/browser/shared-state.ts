// For the browser tests of what every test shares, such as the current
// conditions or the wording: the file's tests run one at a time, on one screen
// size, so that no other copy of them changes it meanwhile.
import { test } from "./account";

export function runAlone(what: string): void {
  test.describe.configure({ mode: "serial" });
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", `${what} is shared by every test`);
  });
}

// The database the browser tests run against.
export const database = () => process.env.E2E_DATABASE_URL!;
