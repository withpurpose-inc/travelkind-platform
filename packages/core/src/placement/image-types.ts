// What a Host sends to place an image, and what is said of how it went.
import type { AuditLog } from "../audit";
import type { Role } from "../identity";
import type {
  AltTextProblem,
  Media,
  MediaRepository,
  MediaWork,
  PhotoSlot,
  UploadProblem,
} from "../media";
import type { Transaction } from "../ports";
import type { PlacementRepository } from "./repository";
import type { Organisations } from "./within";

// Where an image goes: the organisation's logo, or a place on one placement.
export type ImageTarget =
  Readonly<{ kind: "logo" }> | Readonly<{ kind: "photo"; placementId: string; slot: PhotoSlot }>;

export type ImageRefusal =
  | Readonly<{ outcome: "denied" }>
  // No such placement, or place, or image: none that this person reaches.
  | Readonly<{ outcome: "none" }>
  // The placement's status allows no change to it: it is with Admin, or published.
  | Readonly<{ outcome: "locked" }>
  // No storage is set up.
  | Readonly<{ outcome: "unavailable" }>;

export type Said = Readonly<{
  altText: string;
  // That the person has the right to use the image.
  permission: boolean;
}>;

// How taking an image in went.
export type Taken =
  | Readonly<{ outcome: "added"; image: Media }>
  | Readonly<{ outcome: "refused"; problem: UploadProblem }>
  | Readonly<{ outcome: "missing" }>
  | ImageInvalid
  | ImageRefusal;

// What is said of an image is not in order: what it shows, or that it may be used.
export type AltTextInvalid = Readonly<{
  outcome: "invalid";
  field: "altText";
  problem: AltTextProblem;
}>;

export type ImageInvalid =
  AltTextInvalid | Readonly<{ outcome: "invalid"; field: "permission"; problem: "unconfirmed" }>;

// An image with where to see it: a thumbnail, for as long as the link lasts.
// There is none where no storage is set up.
export type ShownImage = Media & Readonly<{ thumbUrl?: string }>;

// What a Host sees of the images of a placement: the organisation's logo and the
// photos in their places, and whether they can be changed.
export type PlacementImages = Readonly<{
  outcome: "listed";
  logo?: ShownImage;
  photos: ReadonlyArray<ShownImage>;
  editable: boolean;
  // Whether images can be taken in here: not where no storage is set up.
  uploadsAvailable: boolean;
}>;

export type Dependencies = Readonly<{
  transaction: Transaction;
  placements: PlacementRepository;
  organisations: Organisations;
  media: MediaRepository;
  audit: AuditLog<Role>;
  // Left out where no storage is set up: nothing is then taken in.
  work?: MediaWork;
}>;
