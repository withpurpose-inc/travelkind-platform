// The published versions of the forms (docs/03 §4). Versions are only added.
import type { Form, FormRepository } from "@travelkind/core";
import { asc, eq, sql } from "drizzle-orm";
import { fieldSet } from "../schema/content";
import { sessionOf } from "../transaction";

export const createFormRepository = (): FormRepository => ({
  async lockPublishing(context) {
    // Held until the transaction ends.
    await sessionOf(context).execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('travelkind form publication'))`,
    );
  },
  async published(context, key) {
    const versions = await sessionOf(context)
      .select({ definition: fieldSet.definition })
      .from(fieldSet)
      .where(eq(fieldSet.key, key))
      .orderBy(asc(fieldSet.version));
    // Only this repository writes the column, with a form.
    return versions.map(({ definition }) => definition as Form);
  },
  async add(context, form) {
    const { key, version } = form;
    await sessionOf(context).insert(fieldSet).values({ key, version, definition: form });
  },
});
