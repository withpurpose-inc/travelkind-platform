// Taking an image in: a signed link to send it to, then, once it is there, the
// checks that decide whether it is kept, and its sizes. Who may do this, and what
// is then recorded, is for the feature that gives the images a place.
import {
  isRecordId,
  ObjectExistsError,
  UnreadableImageError,
  type ImageProcessor,
  type ObjectStorage,
} from "../ports";
import {
  declaredProblem,
  isMediaType,
  mediaProblem,
  type MediaProblem,
  type MediaType,
} from "./rules";
import { MEDIA_VARIANTS, MEDIA_WIDTHS, uploadKey, variantKey, type MediaVariant } from "./variants";

// How long a person has to send a file once the link is given.
export const UPLOAD_LINK_SECONDS = 900;

export type MediaWork = Readonly<{
  storage: ObjectStorage;
  images: ImageProcessor;
  // A new ID for each upload: a random one, which a person cannot guess.
  newId: () => string;
}>;

// A file the decoder cannot read, or that has more pixels than it is allowed.
export type UploadProblem = MediaProblem | "unreadable";

export type Started =
  | Readonly<{
      outcome: "started";
      // Given back to finish the upload.
      id: string;
      url: string;
      method: "PUT";
      headers: Readonly<Record<string, string>>;
      expiresAt: Date;
    }>
  | Readonly<{ outcome: "refused"; problem: MediaProblem }>;

export async function startUpload(
  { storage, newId }: MediaWork,
  {
    organisationId,
    contentType,
    size,
  }: Readonly<{
    organisationId: string;
    contentType: string;
    size: number;
  }>,
): Promise<Started> {
  const problem = declaredProblem(contentType, size);
  if (problem) return { outcome: "refused", problem };
  const id = newId();
  const ticket = await storage.presignUpload(uploadKey(organisationId, id), {
    contentType,
    size,
    expiresInSeconds: UPLOAD_LINK_SECONDS,
  });
  return { outcome: "started", id, ...ticket };
}

export type Finished =
  | Readonly<{ outcome: "finished"; contentType: MediaType; width: number; height: number }>
  | Readonly<{ outcome: "refused"; problem: UploadProblem }>
  // Nothing was uploaded under the ID: never sent, sent too late, or already finished.
  | Readonly<{ outcome: "missing" }>;

const refused = (problem: UploadProblem): Finished => ({ outcome: "refused", problem });

// What is wrong with the file as it is stored, from what the provider says of it
// and from the file itself. The size is looked at before the file is read.
async function stored(
  { storage, images }: MediaWork,
  key: string,
): Promise<
  Readonly<{ problem: UploadProblem } | { bytes: Uint8Array; type: MediaType }> | undefined
> {
  const found = await storage.stat(key);
  if (!found) return undefined;
  const early = declaredProblem(found.contentType, found.size);
  if (early) return { problem: early };
  const bytes = await storage.read(key);
  if (!bytes) return undefined;
  const problem = mediaProblem(bytes, found.contentType);
  if (problem) return { problem };
  // The decoder has the last word on what the file is, and on its size.
  const facts = await images.inspect(bytes);
  if (!facts) return { problem: "unreadable" };
  // The checks above name a type the app takes, which a decoder must agree with.
  if (!isMediaType(found.contentType) || facts.type !== found.contentType) {
    return { problem: "mismatched_type" };
  }
  return { bytes, type: found.contentType };
}

// What `receiveUpload` gives back: how it went, and the ID the image has.
export type Received =
  | Exclude<Finished, { outcome: "finished" }>
  | (Extract<Finished, { outcome: "finished" }> & Readonly<{ id: string }>);

// For a file that came to the server, rather than straight to the storage: puts
// it where an upload waits, and finishes it. It is held to the same checks.
export async function receiveUpload(
  work: MediaWork,
  {
    organisationId,
    contentType,
    bytes,
  }: Readonly<{
    organisationId: string;
    contentType: string;
    bytes: Uint8Array;
  }>,
): Promise<Received> {
  const problem = declaredProblem(contentType, bytes.length);
  if (problem) return { outcome: "refused", problem };
  const id = work.newId();
  await work.storage.write(uploadKey(organisationId, id), bytes, contentType);
  const done = await finishUpload(work, { organisationId, id });
  return done.outcome === "finished" ? { ...done, id } : done;
}

// Makes each size and keeps it, and deletes the upload as given. A file that
// fails any check is deleted too, so that nothing refused is kept.
export async function finishUpload(
  work: MediaWork,
  { organisationId, id }: Readonly<{ organisationId: string; id: string }>,
): Promise<Finished> {
  const { storage, images } = work;
  if (!isRecordId(id)) return { outcome: "missing" };
  const key = uploadKey(organisationId, id);
  const found = await stored(work, key);
  if (!found) return { outcome: "missing" };
  if ("problem" in found) {
    await storage.delete(key);
    return refused(found.problem);
  }
  const widths = MEDIA_VARIANTS.map((variant) =>
    variant === "original" ? undefined : MEDIA_WIDTHS[variant],
  );
  let made;
  try {
    made = await images.render(found.bytes, widths);
  } catch (error) {
    if (!(error instanceof UnreadableImageError)) throw error;
    await storage.delete(key);
    return refused("unreadable");
  }
  const written: MediaVariant[] = [];
  try {
    for (const [index, variant] of MEDIA_VARIANTS.entries()) {
      await storage.write(variantKey(id, variant, found.type), made[index].bytes, found.type);
      written.push(variant);
    }
  } catch (error) {
    // Only what this call wrote: another finishing the same upload owns the rest.
    await Promise.all(
      written.map((variant) => storage.delete(variantKey(id, variant, found.type))),
    );
    // Another got there first.
    if (error instanceof ObjectExistsError) return { outcome: "missing" };
    throw error;
  }
  await storage.delete(key);
  const [original] = made;
  return {
    outcome: "finished",
    contentType: found.type,
    width: original.width,
    height: original.height,
  };
}

// Takes every size of an image out of the private place, for an image that
// was not kept after all.
export async function discardFiles(
  { storage }: MediaWork,
  id: string,
  type: MediaType,
): Promise<void> {
  await Promise.all(MEDIA_VARIANTS.map((variant) => storage.delete(variantKey(id, variant, type))));
}
