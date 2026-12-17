// Applications kept in memory, beside the published placements of the placement
// tests, and the people they share. Scopes reach what the database's would.
import {
  applyToPlacements,
  commitToPlacements,
  feeQuotes,
  decideOnApplications,
  readApplications,
  respondToApplications,
  StaleWriteError,
  supportNotes,
  type Application,
  type FeeSetting,
  type ApplicationCounts,
  type ApplicationRepository,
  type ApplicationScope,
  type SupportNote,
  type User,
} from "../../src";
import { feeRepository, setting } from "../fee/memory";
import { countByStatus, shownOf, updateVersioned } from "../ports/versioned-memory";
import { actor, ADMIN, HOST, idOf, OTHER_HOST, placements, VOLUNTEER } from "../placement/memory";

export { actor, ADMIN, HOST, idOf, OTHER_HOST, VOLUNTEER };

// Who may not apply: no one signed in, and a Host.
export const NOT_APPLICANTS = [
  ["nobody signed in", undefined],
  ["a Host", HOST],
] as const;

const NOW = new Date("2030-02-01T00:00:00Z");

type Options = Readonly<{
  maxActive?: number;
  // The fee settings held: by default, one that has long taken effect.
  settings?: ReadonlyArray<FeeSetting>;
}>;

export function applications(options: Options = {}) {
  const base = placements();
  const saved = new Map<string, Application>();
  const notes: SupportNote[] = [];
  let ticks = 0;
  const now = () => new Date(NOW.getTime() + ++ticks * 1000);
  const placementOf = (application: Application) => base.saved.get(application.placementId)!;
  const reaches = (scope: ApplicationScope, application: Application) => {
    if (scope.kind === "volunteer") return application.volunteerId === scope.userId;
    // Drafts have been sent to no one.
    if (application.status === "draft") return false;
    return (
      scope.kind === "admin" || placementOf(application).organisationId === scope.organisationId
    );
  };

  const repository: ApplicationRepository = {
    async create(_, values) {
      const taken = [...saved.values()].some(
        (one) => one.placementId === values.placementId && one.volunteerId === values.volunteerId,
      );
      if (taken) return undefined;
      const made: Application = {
        ...values,
        id: idOf(300 + saved.size),
        version: 1,
        number: saved.size + 1,
        status: "draft",
        answers: {},
        createdAt: now(),
        updatedAt: now(),
      };
      saved.set(made.id, made);
      return made;
    },
    async find(_, scope, id) {
      // The database fails on what is no ID.
      if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error(`not an ID: ${id}`);
      const found = saved.get(id);
      return found && reaches(scope, found) ? found : undefined;
    },
    async list(_, scope, { statuses, placementId, limit, offset }) {
      return [...saved.values()]
        .filter((one) => reaches(scope, one))
        .filter((one) => !statuses || statuses.includes(one.status))
        .filter((one) => !placementId || one.placementId === placementId)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(offset, offset + limit);
    },
    async countByStatus(_, scope): Promise<ApplicationCounts> {
      return countByStatus(saved, (one) => reaches(scope, one));
    },
    async update(_, read, change) {
      return updateVersioned(saved, read, change, now);
    },
    async discard(_, read) {
      const held = saved.get(read.id);
      if (held?.version !== read.version || held.status !== "draft") throw new StaleWriteError();
      saved.delete(read.id);
    },
    async addNote(_, values) {
      const made = { ...values, id: idOf(500 + notes.length), createdAt: now() };
      notes.push(made);
      return made;
    },
    async notesOf(_, __, applicationId) {
      return notes.filter((one) => one.applicationId === applicationId).reverse();
    },
  };

  const { transaction, organisations, audit } = base;
  const users = {
    // Everyone has an address of their own.
    find: async (_: unknown, id: string): Promise<User | undefined> => ({
      id,
      version: 1,
      email: `${id}@example.test`,
      createdAt: NOW,
    }),
  };
  const dependencies = { transaction, applications: repository, audit, now };
  const apply = applyToPlacements({
    ...dependencies,
    organisations,
    placements: base.repository,
    maxActive: options.maxActive,
  });
  const held = feeRepository(...(options.settings ?? [setting()]));
  const told: Array<Parameters<Parameters<typeof commitToPlacements>[0]["tellCommitted"]>[1]> = [];
  const commit = commitToPlacements({
    ...dependencies,
    fees: feeQuotes({ fees: held.fees }),
    tellCommitted: async (_, committed) => void told.push(committed),
  });
  const decide = decideOnApplications({ ...dependencies, organisations });
  const respond = respondToApplications(dependencies);
  const notesOn = supportNotes(dependencies);
  const read = readApplications({ ...dependencies, organisations, users });

  const { current, shown } = shownOf(saved);
  const sent = (entries: Record<string, string>) => ({
    version: 1,
    sections: ["application"],
    entries,
  });
  // A page shown before the draft was saved again: it no longer matches.
  const staleDraft = async (id: string) => {
    const stale = shown(id);
    await apply.save(VOLUNTEER, shown(id), sent(COMPLETE));
    return stale;
  };
  const COMPLETE = { name: "Vee Olunteer", experience: "Years", availability: "May" };

  async function started(who = VOLUNTEER) {
    const slug = await publishedSlug();
    const result = await apply.start(who, slug);
    if (result.outcome !== "started") throw new Error(`not started: ${result.outcome}`);
    return result.application.id;
  }
  // A published placement of ours, once.
  let publishedId: string | undefined;
  async function publishedPlacement() {
    publishedId ??= await base.publishedOne();
    return publishedId;
  }
  const publishedSlug = async () => base.current(await publishedPlacement()).slug!;
  // A draft to a second placement of ours: a Volunteer may apply to many.
  async function otherDraft() {
    const made = await base.publishedOne("A second placement");
    const result = await apply.start(VOLUNTEER, base.current(made).slug!);
    if (result.outcome !== "started") throw new Error(`not started: ${result.outcome}`);
    const { id } = result.application;
    await apply.save(VOLUNTEER, shown(id), sent(COMPLETE));
    return id;
  }
  // A second Volunteer's application, sent: Hosts see several.
  async function otherSubmitted() {
    const other = actor("someone", "volunteer");
    const result = await apply.start(other, await publishedSlug());
    if (result.outcome !== "started") throw new Error(`not started: ${result.outcome}`);
    const { id } = result.application;
    await apply.save(other, shown(id), sent(COMPLETE));
    await apply.submit(other, shown(id));
    return id;
  }
  async function drafted(entries: Record<string, string> = COMPLETE) {
    const id = await started();
    await apply.save(VOLUNTEER, shown(id), sent(entries));
    return id;
  }
  async function submittedOne() {
    const id = await drafted();
    const result = await apply.submit(VOLUNTEER, shown(id));
    if (result.outcome !== "submitted") throw new Error(`not submitted: ${result.outcome}`);
    return id;
  }

  // Sent, and selected by the Host: what a Volunteer commits to.
  async function selectedOne() {
    const id = await submittedOne();
    const result = await decide.select(HOST, shown(id), "Welcome");
    if (result.outcome !== "decided") throw new Error(`not selected: ${result.outcome}`);
    return id;
  }

  return {
    ...base,
    // The placements', which `repository` here is not.
    placementRepository: base.repository,
    repository,
    apply,
    decide,
    commit,
    respond,
    notesOn,
    read,
    saved,
    notes,
    current,
    shown,
    // The placement's, which the placement tests call `shown`.
    placementShown: base.shown,
    sent,
    COMPLETE,
    staleDraft,
    started,
    otherDraft,
    otherSubmitted,
    placementsOf: base.current,
    placementsSaved: base.saved,
    drafted,
    submittedOne,
    selectedOne,
    // The fee setting a page would have shown, and the quotes made and told of.
    feeSettingShown: () => held.saved.at(-1)!.id,
    fees: held,
    told,
    publishedPlacement,
    publishedSlug,
  };
}
