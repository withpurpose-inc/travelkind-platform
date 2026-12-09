// What images the app takes (docs/09 O18 proposals, until Racheal decides): which
// types, how big, how many, and what a person must say about each. The type is
// read from the bytes, never taken from the name or from what the browser says.

// Each type the app takes, with the ending of the files it is kept in.
export const MEDIA_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type MediaType = keyof typeof MEDIA_TYPES;

export const MEDIA_KINDS = ["logo", "photo"] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

// A placement shows two photos, in these places.
export const PHOTO_SLOTS = [1, 2] as const;
export type PhotoSlot = (typeof PHOTO_SLOTS)[number];

export const isPhotoSlot = (slot: number): slot is PhotoSlot =>
  (PHOTO_SLOTS as ReadonlyArray<number>).includes(slot);

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
// What a decoder is asked to open, however small the file: a few bytes can
// describe an image that fills memory.
export const MAX_MEDIA_PIXELS = 40_000_000;
export const ALT_TEXT_MAX_LENGTH = 250;

const startsWith = (bytes: Uint8Array, expected: ReadonlyArray<number>, at = 0) =>
  expected.every((byte, index) => bytes[at + index] === byte);

const ascii = (text: string) => [...text].map((letter) => letter.charCodeAt(0));

// The type the first bytes of a file say it is: a JPEG starts FF D8 FF, a PNG
// with its eight-byte signature, a WebP with RIFF, a size and WEBP.
export function sniffMediaType(bytes: Uint8Array): MediaType | undefined {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return "image/webp";
  return undefined;
}

// Own keys only: "constructor" is in every object.
export const isMediaType = (type: string): type is MediaType => Object.hasOwn(MEDIA_TYPES, type);

// What is wrong with a file that is about to be uploaded, from what the browser
// says of it: the check that costs nothing, before a link is signed.
export function declaredProblem(type: string, size: number): MediaProblem | undefined {
  if (!Number.isInteger(size) || size < 1) return "empty";
  if (size > MAX_MEDIA_BYTES) return "too_large";
  return isMediaType(type) ? undefined : "unsupported_type";
}

export type MediaProblem = "empty" | "too_large" | "unsupported_type" | "mismatched_type";

// What is wrong with a file that was uploaded, or nothing. `declared` is the type
// the upload was signed for: a file that is another type than it was said to be
// is refused, so that what a Host chose is what is kept.
export function mediaProblem(bytes: Uint8Array, declared: string): MediaProblem | undefined {
  if (bytes.length === 0) return "empty";
  if (bytes.length > MAX_MEDIA_BYTES) return "too_large";
  const actual = sniffMediaType(bytes);
  if (!actual) return "unsupported_type";
  return actual === declared ? undefined : "mismatched_type";
}

export type AltTextProblem = "missing" | "too_long";

// Alt text is required (S07): it is what a person who cannot see the image reads.
export function altTextProblem(text: string): AltTextProblem | undefined {
  const trimmed = text.trim();
  if (trimmed.length === 0) return "missing";
  return trimmed.length > ALT_TEXT_MAX_LENGTH ? "too_long" : undefined;
}
