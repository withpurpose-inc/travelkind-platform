// Adds the wording DATABASE_URL does not hold yet: a release step (ADR-09), run
// after the database migrations.
import { publishContent } from "../src/config/publish-content";
import { releaseDatabaseUrl } from "../src/config/release";

const added = await publishContent(releaseDatabaseUrl(process.env));
console.log(`The wording is in place (${added} added).`);
