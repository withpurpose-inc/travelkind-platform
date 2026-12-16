// Core's use cases for placements, wired to the app's own database and queue.
import { randomUUID } from "node:crypto";
import {
  developPlacements,
  discoverPlacements,
  MAX_MEDIA_PIXELS,
  placementImages,
  readPlacements,
  reviewPlacements,
  savedPlacements,
  tellChangesRequested,
  tellPublished,
  tellSubmitted,
  volunteerFeeNote,
  type JobQueue,
  type NotificationRepository,
  type ObjectStorage,
  type Role,
  type Transaction,
} from "@travelkind/core";
import { createSharpImageProcessor } from "../adapters/images/sharp";
import {
  createAuditLog,
  createContentRepository,
  createMediaRepository,
  createOrganisationRepository,
  createPlacementRepository,
  createSavedPlacementRepository,
  createTermRepository,
  createUserRepository,
} from "@travelkind/db";

type Dependencies = Readonly<{
  transaction: Transaction;
  notifications: NotificationRepository<Role>;
  jobs: JobQueue;
  // Told that a job is saved, so that it need not wait for the next run.
  onJobQueued: () => void;
  // Where images are kept: none where none is set up, and then none are taken.
  storage?: ObjectStorage;
}>;

export function placementUseCases(dependencies: Dependencies) {
  const { transaction, notifications, jobs, onJobQueued, storage } = dependencies;
  const placements = createPlacementRepository();
  const organisations = createOrganisationRepository();
  const audit = createAuditLog();
  const media = createMediaRepository();
  const users = createUserRepository();
  const onSubmitted = tellSubmitted({ users, notifications, jobs });
  const onChangesRequested = tellChangesRequested({ users, notifications, jobs });
  const onPublished = tellPublished({ users, notifications, jobs });
  const develop = developPlacements({
    transaction,
    placements,
    organisations,
    media,
    audit,
    onSubmitted,
    terms: createTermRepository(),
  });
  const review = reviewPlacements({
    transaction,
    placements,
    audit,
    storage,
    onChangesRequested,
    onPublished,
    onImagesRetired: (context, placementId) =>
      jobs.enqueue(context, "media.unpublish", { placementId }),
  });
  const images = placementImages({
    transaction,
    placements,
    organisations,
    media,
    audit,
    work: storage && {
      storage,
      images: createSharpImageProcessor({ maxPixels: MAX_MEDIA_PIXELS }),
      newId: randomUUID,
    },
  });
  // Has the jobs a change saved run soon, when it was made.
  const queued = <Result extends Readonly<{ outcome: string }>>(result: Result, made: string) => {
    if (result.outcome === made) onJobQueued();
    return result;
  };
  return {
    ...develop,
    images,
    submit: async (...given: Parameters<typeof develop.submit>) =>
      queued(await develop.submit(...given), "submitted"),
    ...readPlacements({ transaction, placements, organisations, media, storage }),
    // What a visitor finds, and searches by.
    discover: discoverPlacements({ transaction, placements, organisations }),
    // A Volunteer's saved placements.
    bookmarks: savedPlacements({
      transaction,
      placements,
      organisations,
      saved: createSavedPlacementRepository(),
    }),
    review: {
      ...review,
      requestChanges: async (...given: Parameters<typeof review.requestChanges>) =>
        queued(await review.requestChanges(...given), "reviewed"),
      approveAndPublish: async (...given: Parameters<typeof review.approveAndPublish>) =>
        queued(await review.approveAndPublish(...given), "reviewed"),
      archive: async (...given: Parameters<typeof review.archive>) =>
        queued(await review.archive(...given), "reviewed"),
    },
    feeNote: volunteerFeeNote({ transaction, content: createContentRepository() }),
  };
}
