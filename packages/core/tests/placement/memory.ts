// Placements and their submissions kept in memory, beside the organisations of
// the organisation tests, and the people and form these tests share.
import {
  developPlacements,
  discoverPlacements,
  isLive,
  readPlacements,
  reviewPlacements,
  toForm,
  type Organisation,
  type Placement,
  type PlacementCounts,
  type PlacementRepository,
  type PlacementScope,
  type PlacementSubmission,
} from "../../src";
import { vi } from "vitest";
import { termsMemory } from "../taxonomy/memory";
import { countByStatus, shownOf, updateVersioned } from "../ports/versioned-memory";
import { mediaWork, memoryMedia } from "../media/memory";
import { searchMemory } from "./search-memory";
import { ADMIN, HOST, idOf, inMemory, organisation, OTHER_HOST } from "../organisation/memory";

export {
  actor,
  ADMIN,
  HOST,
  idOf,
  organisation,
  OTHER_HOST,
  VOLUNTEER,
} from "../organisation/memory";

export const FORM = toForm({
  key: "placement",
  version: 2,
  sections: [
    {
      key: "overview",
      wording: { label: "[Overview]" },
      fields: [
        {
          key: "title",
          type: "short_text",
          visibility: "public",
          requiredFor: "placement_submission",
          wording: { label: "[Title]" },
        },
        {
          key: "location",
          type: "short_text",
          visibility: "public",
          wording: { label: "[Location]" },
        },
        {
          key: "delivery_mode",
          type: "choice",
          visibility: "public",
          options: [
            { key: "remote", label: "Remote" },
            { key: "in_person", label: "In person" },
          ],
          wording: { label: "[Mode]" },
        },
        {
          key: "summary",
          type: "long_text",
          visibility: "admin_only",
          wording: { label: "[Summary]" },
        },
        {
          key: "expertise",
          type: "multi_choice",
          visibility: "public",
          optionsFrom: "expertise",
          wording: { label: "[Areas]" },
        },
      ],
    },
  ],
});

export const OURS = organisation({
  id: idOf(1),
  status: "active",
  details: { organisation_name: "Made-up Trust" },
});
const THEIRS = organisation({
  id: idOf(2),
  status: "active",
  memberIds: [OTHER_HOST.userId],
});

export function placements(...held: Organisation[]) {
  const base = inMemory(...(held.length ? held : [OURS, THEIRS]));
  const saved = new Map<string, Placement>();
  const submitted: PlacementSubmission[] = [];
  let ticks = 0;
  const now = () => new Date(Date.UTC(2030, 0, 1, 0, 0, ++ticks));
  const reaches = (scope: PlacementScope, placement: Placement) =>
    scope.kind === "admin" || scope.organisationId === placement.organisationId;
  const find = (scope: PlacementScope, id: string) => {
    // The database fails on what is no ID.
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error(`not an ID: ${id}`);
    const found = saved.get(id);
    return found && reaches(scope, found) ? found : undefined;
  };

  const search = searchMemory(saved, submitted);

  const lockPublicImages = vi.fn(async () => {});
  const repository: PlacementRepository = {
    async create(_, values) {
      const number = saved.size + 1;
      const made: Placement = {
        ...values,
        id: idOf(100 + number),
        version: 1,
        number,
        status: "draft",
        answers: {},
        updatedAt: now(),
      };
      saved.set(made.id, made);
      return made;
    },
    find: async (_, scope, id) => find(scope, id),
    async findMany(_, scope, ids) {
      return [...saved.values()].filter((one) => ids.includes(one.id) && reaches(scope, one));
    },
    async list(_, scope, { statuses, alsoLive, limit, offset }) {
      return [...saved.values()]
        .filter((one) => reaches(scope, one))
        .filter((one) => !statuses || statuses.includes(one.status) || (alsoLive && isLive(one)))
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(offset, offset + limit);
    },
    async countByStatus(_, scope): Promise<PlacementCounts> {
      return countByStatus(saved, (one) => reaches(scope, one));
    },
    async update(_, read, { listing, ...change }) {
      const placement = updateVersioned(saved, read, change, now);
      if (listing) search.listings.set(read.id, listing);
      return placement;
    },
    async addSubmission(_, draft) {
      const made = { ...draft, id: idOf(200 + submitted.length), submittedAt: now() };
      submitted.push(made);
      return made;
    },
    async reviewLatest(_, { currentSubmissionId }, review) {
      const at = submitted.findIndex(({ id }) => id === currentSubmissionId);
      const reviewed: PlacementSubmission = {
        ...submitted[at],
        messageToHost: review.messageToHost,
        internalNote: review.internalNote,
        decision: review.decision,
        decidedBy: review.decidedBy,
        decidedAt: review.decision ? now() : undefined,
      };
      submitted[at] = reviewed;
      return reviewed;
    },
    async findPublished(_, slug) {
      const found = [...saved.values()].find((one) => one.slug === slug);
      const submission = submitted.find(({ id }) => id === found?.publishedSubmissionId);
      return found && isLive(found) && submission ? { placement: found, submission } : undefined;
    },
    async findPublishedAmong(context, slugs) {
      const found = await Promise.all(slugs.map((slug) => repository.findPublished(context, slug)));
      return found.flatMap((one) => one ?? []);
    },
    async findLive(_, id) {
      const found = saved.get(id);
      const submission = submitted.find(({ id: one }) => one === found?.publishedSubmissionId);
      return found && isLive(found) && submission ? { placement: found, submission } : undefined;
    },
    ...search.repository,
    async liveImages(_, organisationId) {
      return [...saved.values()]
        .filter((one) => one.organisationId === organisationId && isLive(one))
        .flatMap((one) => submitted.find(({ id }) => id === one.publishedSubmissionId)!.images);
    },
    lockPublicImages,
    async findSubmission(_, id) {
      return submitted.find((one) => one.id === id);
    },
    async submissionsOf(_, scope, placementId) {
      if (!find(scope, placementId)) return [];
      return submitted.filter((one) => one.placementId === placementId).reverse();
    },
  };

  const { transaction, organisations, audit } = base;
  // The images of placements, and the files they are made into: each upload has
  // an ID of its own, which is a record ID.
  let count = 0;
  const files = mediaWork(() => `0b0e6f0c-5d3a-4a64-9a39-${String(++count).padStart(12, "0")}`);
  const media = memoryMedia();
  const kept = termsMemory();
  const dependencies = { transaction, placements: repository, organisations, audit };
  const onSubmitted = vi.fn(async () => {});
  const develop = developPlacements({
    ...dependencies,
    media: media.repository,
    form: FORM,
    terms: kept.terms,
    onSubmitted,
  });
  const onChangesRequested = vi.fn(async () => {});
  const onPublished = vi.fn(async () => {});
  const onImagesRetired = vi.fn(async () => {});
  const review = reviewPlacements({
    ...dependencies,
    storage: files.storage,
    form: FORM,
    onChangesRequested,
    onPublished,
    onImagesRetired,
  });
  const discover = discoverPlacements(dependencies);
  const read = readPlacements({
    ...dependencies,
    media: media.repository,
    storage: files.storage,
  });

  const { current, shown } = shownOf(saved);
  const sent = (entries: Record<string, string>) => ({
    version: FORM.version,
    sections: ["overview"],
    entries,
  });

  // A draft of ours, with a title.
  async function drafted(title = "A made-up placement", by = HOST) {
    const made = await develop.create(by);
    if (made.outcome !== "saved") throw new Error(`no placement: ${made.outcome}`);
    const { id } = made.placement;
    await develop.save(by, shown(id), sent({ title }));
    return id;
  }
  async function submittedOne(title?: string) {
    const id = await drafted(title);
    await develop.submit(HOST, shown(id));
    return id;
  }
  const said = { message: "[Message]", note: "[Note]" };
  async function publishedOne(title?: string) {
    const id = await submittedOne(title);
    await review.approveAndPublish(ADMIN, shown(id), said);
    return id;
  }

  return {
    ...base,
    repository,
    // The organisations, which `saved` (the placements) hides.
    organisationsSaved: base.saved,
    media,
    files,
    // The terms the form takes its choices from.
    terms: kept,
    develop,
    discover,
    listings: search.listings,
    onSubmitted,
    onChangesRequested,
    onPublished,
    onImagesRetired,
    lockPublicImages,
    review,
    read,
    saved,
    submitted,
    current,
    shown,
    sent,
    said,
    drafted,
    submittedOne,
    publishedOne,
  };
}
