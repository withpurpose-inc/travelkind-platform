// What a Host sends to place an image, and what is said of how it went.
import type { AltTextProblem, Media, PhotoSlot, UploadProblem } from "../media";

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

export type ImageInvalid = Readonly<{
  outcome: "invalid";
  field: "altText" | "permission";
  problem: AltTextProblem | "unconfirmed";
}>;
