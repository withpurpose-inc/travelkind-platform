// What a Host's image forms do. The rules are core's: this says who asks, reads
// what was sent, and says what came of it.
import "server-only";
import {
  declaredProblem,
  type AltTextProblem,
  type ImageRefusal,
  type ImageTarget,
  type Taken,
} from "@travelkind/core";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import {
  IMAGE_FIELD,
  type ImageFormState,
  type ImageProblem,
  type ImageSlot,
  type ImageStart,
} from "@/features/placements/image-state";
import { placementEditAt } from "@/features/site/routes";
import { textOf } from "./form-text";
import { requireRole } from "./guard";
import { getServices } from "./services";

const targetOf = (placementId: string, slot: ImageSlot): ImageTarget =>
  slot === "logo" ? { kind: "logo" } : { kind: "photo", placementId, slot };

// Someone who may not, and what is not there, are no page; the rest is told.
function refusal(result: ImageRefusal): ImageProblem {
  if (result.outcome === "denied" || result.outcome === "none") notFound();
  return result.outcome;
}

const ALT_PROBLEMS = {
  missing: "altText_missing",
  too_long: "altText_too_long",
} as const satisfies Record<AltTextProblem, ImageProblem>;

// The Host who is editing this placement: the one who may change its images.
const editor = (placementId: string) => requireRole("host_member", placementEditAt(placementId));

// What came of taking an image in, in the words of a form.
function problemOf(result: Exclude<Taken, { outcome: "added" }>): ImageProblem {
  if (result.outcome === "refused") return result.problem;
  if (result.outcome === "missing") return "missing";
  if (result.outcome !== "invalid") return refusal(result);
  return result.field === "permission" ? "permission" : ALT_PROBLEMS[result.problem];
}

const saidIn = (form: FormData) => ({
  altText: textOf(form, IMAGE_FIELD.altText),
  // A tick box sends its value only when ticked.
  permission: textOf(form, IMAGE_FIELD.permission) !== "",
});

function stateOf(result: Taken, altText: string): ImageFormState {
  if (result.outcome === "added") {
    refresh();
    return { saved: true };
  }
  return { problem: problemOf(result), altText };
}

// Sends the file in the form to the server: for a browser that runs no script.
export async function uploadImageForm(
  placementId: string,
  slot: ImageSlot,
  form: FormData,
): Promise<ImageFormState> {
  const actor = await editor(placementId);
  const said = saidIn(form);
  const file = form instanceof FormData ? form.get(IMAGE_FIELD.file) : null;
  if (!(file instanceof File) || file.size === 0)
    return { problem: "no_file", altText: said.altText };
  // Before the file is read: what the browser says of it costs nothing to check.
  const early = declaredProblem(file.type, file.size);
  if (early) return { problem: early, altText: said.altText };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const taken = await getServices().placements.images.upload(
    actor,
    targetOf(placementId, slot),
    { contentType: file.type, bytes },
    said,
  );
  return stateOf(taken, said.altText);
}

// For a script that sends the file to the storage itself: the link to send it to,
// given once what was said of the file is in order.
export async function startImageUpload(
  placementId: string,
  slot: ImageSlot,
  asked: Readonly<{ contentType: string; size: number }>,
  form: FormData,
): Promise<ImageStart> {
  const actor = await editor(placementId);
  const started = await getServices().placements.images.start(actor, targetOf(placementId, slot), {
    ...asked,
    ...saidIn(form),
  });
  if (started.outcome !== "started") return { ok: false, problem: problemOf(started) };
  const { id, url, method, headers } = started;
  return { ok: true, id, url, method, headers };
}

// Said once the script has sent the file to the link.
export async function finishImageUpload(
  placementId: string,
  slot: ImageSlot,
  id: string,
  form: FormData,
): Promise<ImageFormState> {
  const actor = await editor(placementId);
  const said = saidIn(form);
  const taken = await getServices().placements.images.finish(actor, targetOf(placementId, slot), {
    id,
    ...said,
  });
  return stateOf(taken, said.altText);
}

export async function describeImage(
  placementId: string,
  slot: ImageSlot,
  form: FormData,
): Promise<ImageFormState> {
  const actor = await editor(placementId);
  const altText = textOf(form, IMAGE_FIELD.altText);
  const result = await getServices().placements.images.describe(
    actor,
    targetOf(placementId, slot),
    altText,
  );
  if (result.outcome === "described") {
    refresh();
    return { saved: true };
  }
  if (result.outcome === "invalid") return { problem: ALT_PROBLEMS[result.problem], altText };
  return { problem: refusal(result), altText };
}

export async function removeImage(placementId: string, slot: ImageSlot): Promise<ImageFormState> {
  const actor = await editor(placementId);
  const result = await getServices().placements.images.remove(actor, targetOf(placementId, slot));
  if (result.outcome === "removed") {
    refresh();
    return { saved: true };
  }
  return { problem: refusal(result) };
}
