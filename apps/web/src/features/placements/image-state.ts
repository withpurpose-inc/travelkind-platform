// What a Host is told of an image they gave, and how a form names where it goes.
import {
  MEDIA_TYPES,
  type MediaProblem,
  type PhotoSlot,
  type UploadProblem,
} from "@travelkind/core";

// The logo, or one of the two photo places. It is what a form is bound to.
export type ImageSlot = "logo" | PhotoSlot;

// What a form says is wrong, besides what the file itself is refused for.
export type ImageProblem =
  | MediaProblem
  | UploadProblem
  | "altText_missing"
  | "altText_too_long"
  | "permission"
  | "no_file"
  // The placement is with TravelKind, or published: its images do not change.
  | "locked"
  // No storage is set up where this runs.
  | "unavailable"
  // The file never arrived, or was taken already.
  | "missing"
  // The browser could not send the file, or the server did not answer.
  | "upload_failed";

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

// The kinds of file a browser offers to choose: those that are taken.
export const IMAGE_ACCEPT = Object.keys(MEDIA_TYPES).join(",");

// What a form sends along with the file.
export const IMAGE_FIELD = { file: "image", altText: "altText", permission: "permission" } as const;

// What an image's form is sent to, once the placement and the place are chosen.
export type ImageAction = (before: ImageFormState, form: FormData) => Promise<ImageFormState>;

export type SlotActions = Readonly<{
  // Takes the file in the form to the server: for a browser without a script.
  upload: ImageAction;
  describe: ImageAction;
  remove: ImageAction;
  // For a script that sends the file to the storage itself.
  // Given what is said of the file, which is not the file: that goes to the link.
  start: (asked: { contentType: string; size: number }, said: FormData) => Promise<ImageStart>;
  finish: (id: string, form: FormData) => Promise<ImageFormState>;
}>;

// The same, before they are chosen: the actions of the page, which name both.
export type PlacementImageActions = {
  [Name in keyof SlotActions]: (
    placementId: string,
    slot: ImageSlot,
    ...given: Parameters<SlotActions[Name]>
  ) => ReturnType<SlotActions[Name]>;
};
