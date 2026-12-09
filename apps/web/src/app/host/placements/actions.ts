// The placement forms' Server Actions (Next.js). Keep their names: a form
// already open names the one it sends to (docs/02, ADR-09).
"use server";

import type { SectionFormState } from "@/features/forms/state";
import type { ImageFormState, ImageSlot, ImageStart } from "@/features/placements/image-state";
import type { SubmitState } from "@/features/placements/submit-state";
import {
  describeImage,
  finishImageUpload,
  removeImage,
  startImageUpload,
  uploadImageForm,
} from "@/server/placement-image-forms";
import {
  startPlacement,
  startRevision,
  submitPlacement,
  submitPlacementSection,
} from "@/server/placement-forms";

export async function createPlacement(): Promise<void> {
  await startPlacement();
}

export async function revisePlacement(id: string, form: FormData): Promise<void> {
  await startRevision(id, form);
}

export async function savePlacementSection(
  id: string,
  _: SectionFormState,
  form: FormData,
): Promise<SectionFormState> {
  return submitPlacementSection(id, form);
}

export async function sendPlacement(
  id: string,
  _: SubmitState,
  form: FormData,
): Promise<SubmitState> {
  return submitPlacement(id, form);
}

// The images on the placement's page. A form without a script sends the file to
// `uploadPlacementImage`; one with a script asks for a link, sends the file there
// and then calls `finishPlacementImage`.
export async function uploadPlacementImage(
  id: string,
  slot: ImageSlot,
  _: ImageFormState,
  form: FormData,
): Promise<ImageFormState> {
  return uploadImageForm(id, slot, form);
}

export async function startPlacementImage(
  id: string,
  slot: ImageSlot,
  asked: { contentType: string; size: number },
  said: FormData,
): Promise<ImageStart> {
  return startImageUpload(id, slot, asked, said);
}

export async function finishPlacementImage(
  id: string,
  slot: ImageSlot,
  imageId: string,
  form: FormData,
): Promise<ImageFormState> {
  return finishImageUpload(id, slot, imageId, form);
}

export async function describePlacementImage(
  id: string,
  slot: ImageSlot,
  _: ImageFormState,
  form: FormData,
): Promise<ImageFormState> {
  return describeImage(id, slot, form);
}

export async function removePlacementImage(id: string, slot: ImageSlot): Promise<ImageFormState> {
  return removeImage(id, slot);
}
