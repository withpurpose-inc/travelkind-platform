// What a Host is told of an image they gave, and how a form names where it goes.
import type { MediaProblem, PhotoSlot, UploadProblem } from "@travelkind/core";

// The logo, or one of the two photo places. It is what a form is bound to.
export type ImageSlot = "logo" | PhotoSlot;

const IMAGE_PROBLEMS = [
  "altText_missing",
  "altText_too_long",
  "permission",
  "no_file",
  // The placement is with TravelKind, or published: its images do not change.
  "locked",
  // No storage is set up where this runs.
  "unavailable",
  // The file never arrived, or was taken already.
  "missing",
] as const;

export type ImageProblem = MediaProblem | UploadProblem | (typeof IMAGE_PROBLEMS)[number];

export type ImageFormState = Readonly<{
  saved?: boolean;
  problem?: ImageProblem;
  // What was typed, to be shown again after a problem.
  altText?: string;
}>;

// What a script that sends the file itself is given: where to send it.
export type ImageStart =
  | Readonly<{
      ok: true;
      id: string;
      url: string;
      method: "PUT";
      headers: Readonly<Record<string, string>>;
    }>
  | Readonly<{ ok: false; problem: ImageProblem }>;

// What a form sends along with the file.
export const IMAGE_FIELD = { file: "image", altText: "altText", permission: "permission" } as const;
