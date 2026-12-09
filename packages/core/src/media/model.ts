// An image a Host gives: the organisation's logo, or one of a placement's two
// photos (docs/03 §2). A record keeps where its files are by the id, never an
// address, and exists only once its file was checked and made into its sizes.
import type { MediaKind, MediaType, PhotoSlot } from "./rules";

type Described = Readonly<{
  id: string;
  organisationId: string;
  contentType: MediaType;
  // Of the image as kept, whatever its type.
  width: number;
  height: number;
  altText: string;
  // Who said they had permission to use it.
  uploadedBy: string;
  createdAt: Date;
}>;

// One for the organisation, reused wherever a placement shows it.
export type Logo = Described & Readonly<{ kind: Extract<MediaKind, "logo"> }>;

export type Photo = Described &
  Readonly<{ kind: Extract<MediaKind, "photo">; placementId: string; slot: PhotoSlot }>;

export type Media = Logo | Photo;

// What is made when one is added.
export type MediaDraft = Omit<Logo, "createdAt"> | Omit<Photo, "createdAt">;
