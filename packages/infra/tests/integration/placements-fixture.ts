// What the integration tests of placements share: the services over a database of
// their own, an active Host and an Admin, and the steps that reach a state.
import { currentForm, type Actor, type Role } from "@travelkind/core";
import { createDatabase, createOrganisationRepository, createUserRepository } from "@travelkind/db";
import { afterEach, beforeEach } from "vitest";
import { createTestApp, TRIGGER_SECRET } from "../../../../tools/test-app";
import { requiredAnswers } from "../../../../tools/required-answers";
import { query } from "../../../../tools/test-database";
import { createServices, loadConfig, type Services } from "../../src";

export const form = currentForm("placement");
const sections = form.sections.map(({ key }) => key);
const entries = requiredAnswers(form);
export const sent = (changes: Record<string, string> = {}) => ({
  version: form.version,
  sections,
  entries: { ...entries, ...changes },
});
export const SAID = { message: "[Message]", note: "[Note]" };

export let app: Awaited<ReturnType<typeof createTestApp>>;
export let services: Services;
export let host: Actor;
export let otherHost: Actor;
export let admin: Actor;

// People, and an active organisation for each Host.
async function people() {
  const database = createDatabase({ url: app.url, poolSize: 1 });
  const users = createUserRepository();
  const organisations = createOrganisationRepository();
  const person = (name: string, role: Role, organisation = false) =>
    database.transaction.run(async (context): Promise<Actor> => {
      const user = await users.add(context, { email: `${name}@example.test` });
      const userId = user!.id;
      if (organisation) {
        const made = await organisations.create(context, userId, {
          status: "ready_to_sign",
          details: { organisation_name: "Made-up Trust" },
          detailsFormVersion: 1,
        });
        await organisations.activate(context, made);
      }
      return { userId, roles: [role], emailVerified: true };
    });
  try {
    host = await person("host", "host_member", true);
    otherHost = await person("other", "host_member", true);
    admin = await person("admin", "admin");
    await database.transaction.run((context) => users.grantRole(context, admin.userId, "admin"));
  } finally {
    await database.close();
  }
}

// Each test has a database of its own.
export function useServices() {
  beforeEach(async () => {
    app = await createTestApp();
    services = createServices(loadConfig(app.env), { report: () => {} });
    await people();
  });
  afterEach(async () => {
    await services.close();
    await app.drop();
  });
}

// Acts through services of their own, on the same database, where no worker runs:
// what the action queued is run only if the action asks for it.
export async function whereRequestsRunJobs(
  act: (triggered: Services) => Promise<void>,
  settings: Readonly<Record<string, string>> = {},
) {
  const env = {
    ...app.env,
    JOBS_MODE: "trigger",
    JOB_TRIGGER_SECRET: TRIGGER_SECRET,
    ...settings,
  };
  const triggered = createServices(loadConfig(env), { report: () => {} });
  try {
    await act(triggered);
  } finally {
    await triggered.close();
  }
}

export const rows = <Row extends object = Record<string, string>>(sql: string) =>
  query<Row>(app.url, sql);

export async function current(id: string) {
  const record = await services.placements.forReview(admin, id);
  return record!;
}
export const shown = async (id: string) => ({
  id,
  recordVersion: (await current(id)).placement.version,
});

export async function create(actor = host) {
  const made = await services.placements.create(actor);
  if (made.outcome !== "saved") throw new Error(made.outcome);
  return made.placement;
}

export async function submitted(title = "Made-up placement") {
  const { id } = await create();
  await services.placements.save(host, await shown(id), sent({ title }));
  await services.placements.submit(host, await shown(id));
  return id;
}
