// Makes the account the web server and the worker sign in with (docs/02 §4): a
// release step (ADR-09), run after the others, which may have made new tables.
// The account reads and writes the rows of the app's tables and the job queue's.
// It can't make, change or drop a table, so it can't switch off the triggers that
// keep the history append-only, and it has no way to what the release step notes
// of itself.
//
// APP_DATABASE_PASSWORD is the account's password, used when the account is first
// made. Without it nothing is done: the app then signs in as the owner.
import { asOwner } from "./as-owner.mjs";
import { makeAccount } from "./make-account.mjs";

const password = process.env.APP_DATABASE_PASSWORD;

if (!password) {
  console.log("APP_DATABASE_PASSWORD is not set: no account is made for the app.");
} else {
  await asOwner("travelkind app account", async (client) => {
    // The schemas hold the app's tables and the job queue's.
    await makeAccount(client, {
      name: "travelkind_app",
      password,
      schemas: ["public", "pgboss"],
    });
    console.log("The app's database account is in place.");
  });
}
