// Where image records are kept. packages/db implements this.
import type { TransactionContext } from "../ports";
import type { Logo, Media, MediaDraft, Photo } from "./model";

export interface MediaRepository {
  // Rejects when the organisation already has a logo, or the placement a photo
  // in that place: a replacement removes the old one first.
  add(context: TransactionContext, draft: MediaDraft): Promise<Media>;
  // Nothing for one of another organisation, as for one that isn't there.
  find(context: TransactionContext, organisationId: string, id: string): Promise<Media | undefined>;
  logoOf(context: TransactionContext, organisationId: string): Promise<Logo | undefined>;
  // In their places, the first first. The caller has shown the placement is theirs.
  photosOf(context: TransactionContext, placementId: string): Promise<ReadonlyArray<Photo>>;
  describe(context: TransactionContext, id: string, altText: string): Promise<void>;
  // Which of the IDs an image record, or an image a submission was sent with, still
  // has: those files are not to be swept.
  inUse(context: TransactionContext, ids: ReadonlyArray<string>): Promise<ReadonlySet<string>>;
  remove(context: TransactionContext, id: string): Promise<void>;
}
