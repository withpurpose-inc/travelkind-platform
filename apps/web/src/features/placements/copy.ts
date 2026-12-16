// The wording of a Host's placement pages. PROVISIONAL: headings and short names
// are the wireframe's (handoff dist/placements/); bracketed text is a placeholder.
import type { PlacementStatus } from "@travelkind/core";
import type { ImageProblem, ImageSlot } from "./image-state";
import { pagerWords } from "@/features/site/copy";

export const placementsCopy = {
  title: "Your placements",
  link: "Placements",
  workspace: "Organisation workspace",
  create: "Create placement",
  nextAction: {
    title: "Develop a placement",
    body: "[Describe a need your organisation has identified. TravelKind reviews it before publication.]",
  },
  none: "[No placements yet.]",
  locked: "[Available when your organisation is active.]",
  all: "[All placements]",
  untitled: "Untitled draft",
  changed: "[Last changed]",
  status: "Status",
  statuses: {
    draft: "Draft",
    submitted: "Submitted",
    under_review: "Under review",
    changes_requested: "Changes requested",
    published: "Published",
    archived: "Archived",
  } satisfies Record<PlacementStatus, string>,
  actions: {
    continue: "Continue draft",
    revise: "Revise placement",
    viewSubmitted: "View submitted information",
    view: "[View information]",
    status: "View status / history",
    startRevision: "[Change this placement]",
    revising: "[Starting]",
  },
  stats: {
    label: "[Your placements at a glance]",
    total: "Placements",
    awaiting: "[Awaiting TravelKind]",
    published: "Published",
  },
  pager: { label: "[Pages of placements]", ...pagerWords },
  // A placement in a list.
  card: { view: "View placement", commitment: "Commitment" },
  editor: {
    back: "Host dashboard",
    eyebrow: "Individual placement",
    title: "Develop a placement",
    intro: "Start with the need your organisation has identified.",
    lastSaved: "Last saved",
    requested: "TravelKind requested changes",
    readOnly: "This submission is currently read-only.",
    sections: "[Sections]",
    done: "[Done]",
    preview: "Preview placement",
    previewHint: "Preview shows your saved answers.",
    previewUnsaved: "Unsaved typing is kept here, but not shown in the preview until you save.",
  },
  // The images of a placement. The names of the places are the wireframe's;
  // the rest is bracketed: it is for TravelKind to word.
  images: {
    heading: "[Images]",
    intro: "[Add a logo and up to two photos. JPEG, PNG or WebP, up to 5 MB each.]",
    slots: {
      logo: "Organisation logo (optional)",
      1: "Placement photo (optional)",
      2: "Additional placement photo (optional)",
    } satisfies Record<ImageSlot, string>,
    empty: "[No image yet.]",
    choose: "[Choose a file, or drop it here]",
    selected: "[Selected:]",
    fileLabel: "[Image file]",
    altText: "Photo description",
    altHint: "[Say what the image shows, for people who cannot see it.]",
    permission: "[I have the right to use this image, and TravelKind may show it.]",
    upload: "[Upload image]",
    replace: "[Replace image]",
    uploading: "[Uploading…]",
    progress: (percent: number) => `[Uploading: ${percent}%]`,
    remove: "[Remove image]",
    removing: "[Removing…]",
    saveText: "[Save description]",
    saving: "[Saving…]",
    saved: "[Saved.]",
    locked: "[Images cannot be changed while the placement is with TravelKind.]",
    unavailable: "[Image uploads are not set up yet.]",
    problems: {
      empty: "[The file is empty.]",
      too_large: "[The file is over 5 MB.]",
      unsupported_type: "[Only JPEG, PNG and WebP images are taken.]",
      mismatched_type: "[The file is not the kind of image it says it is.]",
      unreadable: "[The file could not be read as an image.]",
      altText_missing: "[Describe the image.]",
      altText_too_long: "[The description is over 250 characters.]",
      permission: "[Tick to confirm you may use this image.]",
      no_file: "[Choose an image file first.]",
      locked: "[This placement can no longer be changed.]",
      unavailable: "[Image uploads are not set up yet.]",
      missing: "[The file did not arrive. Try again.]",
      upload_failed: "[The upload did not finish. Try again.]",
    } satisfies Record<ImageProblem, string>,
  },
  // The images shown on a placement, each under what the wireframe calls it.
  pictures: {
    logo: "Organisation logo",
    photo: "Placement photo",
    more: "Additional placement photo",
  },
  // What a volunteer would see, checked before it is submitted (docs/11).
  preview: {
    back: "Host dashboard",
    eyebrow: "Individual placement",
    intro: "Check the information a volunteer would see before submitting to TravelKind.",
    fee: "Volunteer application and fees",
    apply: "Apply",
    save: "Save",
    later: "[Applying opens when volunteer applications do.]",
    edit: "Edit draft",
    submit: "Submit to TravelKind",
    missing: "[These answers are needed before you can submit]",
    missingIn: "in",
    problems: {
      incomplete:
        "[Some required answers are missing, so it was not submitted. They are listed above.]",
      stale:
        "[This placement was changed somewhere else, so it was not submitted. It is shown again: check it, then submit.]",
    },
  },
  // A published placement, as anyone reads it.
  public: {
    back: "Placement search",
    published: "Published",
    // What a page says of itself where the placement has no summary.
    shared: "[A professional volunteering placement with TravelKind.]",
  },
  // Where a placement stands, and what comes next.
  progress: {
    eyebrow: "Individual placement",
    title: "Placement progress",
    intro: "Your placement status, TravelKind feedback and next action.",
    next: "What happens next",
    publicPage: "View public page",
    message: "Message from TravelKind",
    activity: "Activity",
    stages: "[Stages]",
    done: "[done]",
    steps: ["Draft", "Submitted", "Under review", "Published"],
    nextStep: {
      draft:
        "[Finish the required sections, preview your placement, then submit it to TravelKind.]",
      submitted: "TravelKind will review your submission.",
      under_review: "[TravelKind is reviewing your placement.]",
      changes_requested:
        "[TravelKind asked for changes. Revise your placement, then submit it again.]",
      published: "[Your placement is published.]",
      archived: "[This placement is no longer published.]",
    } satisfies Record<PlacementStatus, string>,
    events: {
      saved: "Draft saved",
      submitted: "Placement submitted",
      changes_requested: "Changes requested",
      approved: "Approved",
    },
  },
} as const;
