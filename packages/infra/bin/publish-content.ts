// Adds the wording DATABASE_URL does not hold yet, and the form versions, then
// brings unsigned organisations and what published placements are searched by up
// to date with them: a release step (ADR-09), run after the database migrations.
import { publishContent } from "../src/config/publish-content";
import { releaseDatabaseUrl } from "../src/config/release";

const url = releaseDatabaseUrl(process.env);
const { blocks, forms, recomputed, listed } = await publishContent(url);
console.log(`The wording is in place (${blocks} added).`);
console.log(`The forms are in place (new: ${forms.join(", ") || "none"}).`);
console.log(`Organisations are up to date (status changed: ${recomputed}).`);
console.log(`Published placements can be searched (${listed} listed).`);
