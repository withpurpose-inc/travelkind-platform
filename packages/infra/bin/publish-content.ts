// Adds the wording DATABASE_URL does not hold yet, and the form versions: a
// release step (ADR-09), run after the database migrations.
import { publishContent } from "../src/config/publish-content";
import { releaseDatabaseUrl } from "../src/config/release";

const { blocks, forms } = await publishContent(releaseDatabaseUrl(process.env));
console.log(`The wording is in place (${blocks} added).`);
console.log(`The forms are in place (new: ${forms.join(", ") || "none"}).`);
