// A released database, and core's organisation use cases wired to it, for the
// tests that need both.
import {
  currentForm,
  currentForms,
  saveDetails,
  type Actor,
  type DetailsSubmission,
  type Form,
  type OrganisationRepository,
} from "@travelkind/core";
import {
  createAuditLog,
  createDatabase,
  createOrganisationRepository,
  createUserRepository,
  type Database,
} from "@travelkind/db";
import { afterEach, beforeEach } from "vitest";
import {
  createTestDatabase,
  migrate,
  query,
  type TestDatabase,
} from "../../../../tools/test-database";
import { publishContent } from "../../src/config/publish-content";

export const FORM = currentForm("organisation_details");

// Everything version 1 requires for signing.
export const ANSWERS: Readonly<Record<string, string>> = {
  organisation_name: "Made-up Trust",
  country_or_region: "Made-up land",
  main_contact: "A Person, coordinator",
  contact_email: "contact@example.test",
  identified_need: "A made-up need",
  hosting_readiness: "Made-up readiness",
};

export const submission = (changes: Partial<DetailsSubmission> = {}, form: Form = FORM) => ({
  version: form.version,
  sections: form.sections.map(({ key }) => key),
  entries: ANSWERS,
  ...changes,
});

export function organisationApp() {
  let server: TestDatabase;
  let database: Database;

  beforeEach(async () => {
    server = await createTestDatabase();
    await migrate(server.url);
    await publishContent(server.url, currentForms());
    database = createDatabase({ url: server.url, poolSize: 4 });
  });
  afterEach(async () => {
    await database.close();
    await server.drop();
  });

  const organisations = createOrganisationRepository();
  const audit = createAuditLog();

  return {
    url: () => server.url,
    // A new Host member, saved as a user.
    async host(name: string): Promise<Actor> {
      const saved = await database.transaction.run((context) =>
        createUserRepository().add(context, { email: `${name}@example.test` }),
      );
      if (!saved) throw new Error(`${name} is saved already`);
      return { userId: saved.id, roles: ["host_member"], emailVerified: true };
    },
    organisations,
    save: (
      actor: Actor,
      sent: DetailsSubmission,
      using: OrganisationRepository = organisations,
    ) => {
      const { transaction } = database;
      const save = saveDetails({ transaction, organisations: using, audit, form: FORM });
      return save(actor, sent);
    },
    rows: <Row extends object>(sql: string) => query<Row>(server.url, sql),
  };
}
