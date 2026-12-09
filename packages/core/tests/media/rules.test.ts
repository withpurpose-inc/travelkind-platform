// What images the app takes, and how it tells what a file really is.
import { describe, expect, it } from "vitest";
import {
  ALT_TEXT_MAX_LENGTH,
  altTextProblem,
  isMediaType,
  MAX_MEDIA_BYTES,
  mediaProblem,
  sniffMediaType,
  uploadKey,
  variantKey,
  isStorageKey,
} from "../../src";

const bytes = (...values: number[]) => Uint8Array.from(values);
const ascii = (text: string) => [...text].map((letter) => letter.charCodeAt(0));

const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0x10);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0);
const WEBP = bytes(...ascii("RIFF"), 1, 0, 0, 0, ...ascii("WEBP"), 0);

describe("the type a file says it is", () => {
  it.each([
    ["image/jpeg", JPEG],
    ["image/png", PNG],
    ["image/webp", WEBP],
  ])("is %s for its first bytes", (type, file) => {
    expect(sniffMediaType(file)).toBe(type);
  });

  it.each([
    ["text", bytes(...ascii("<svg xmlns='http://www.w3.org/2000/svg'/>"))],
    ["a GIF", bytes(...ascii("GIF89a"), 1, 0)],
    ["a RIFF file that is not a WebP", bytes(...ascii("RIFF"), 1, 0, 0, 0, ...ascii("WAVE"))],
    ["a JPEG start cut short of its third byte", bytes(0xff, 0xd8, 0x00, 0xe0)],
    ["a PNG cut short of its signature", bytes(0x89, 0x50, 0x4e, 0x47)],
    ["nothing", bytes()],
  ])("is none for %s", (_, file) => {
    expect(sniffMediaType(file)).toBeUndefined();
  });

  it("knows the types it takes by name", () => {
    expect(["image/jpeg", "image/png", "image/webp"].every(isMediaType)).toBe(true);
    expect(["image/gif", "image/svg+xml", "", "constructor"].some(isMediaType)).toBe(false);
  });
});

describe("what is wrong with an uploaded file", () => {
  it("is nothing for a file that is what it was said to be", () => {
    expect(mediaProblem(JPEG, "image/jpeg")).toBeUndefined();
    expect(mediaProblem(PNG, "image/png")).toBeUndefined();
  });

  it("refuses an empty file, before any other check", () => {
    expect(mediaProblem(bytes(), "image/png")).toBe("empty");
  });

  it("takes a file of exactly the largest size, and refuses one byte more", () => {
    const sized = (size: number) => {
      const file = new Uint8Array(size);
      file.set(JPEG);
      return file;
    };
    expect(mediaProblem(sized(MAX_MEDIA_BYTES), "image/jpeg")).toBeUndefined();
    expect(mediaProblem(sized(MAX_MEDIA_BYTES + 1), "image/jpeg")).toBe("too_large");
  });

  it("refuses a type the app does not take, whatever the name or the declared type", () => {
    expect(mediaProblem(bytes(...ascii("GIF89a"), 1), "image/gif")).toBe("unsupported_type");
    expect(mediaProblem(bytes(...ascii("<script>")), "image/png")).toBe("unsupported_type");
  });

  it("refuses a file that is another type than the upload was signed for", () => {
    expect(mediaProblem(PNG, "image/jpeg")).toBe("mismatched_type");
  });
});

describe("alt text", () => {
  it.each(["", "   ", "\n\t"])("is missing as %j", (text) => {
    expect(altTextProblem(text)).toBe("missing");
  });

  it("is taken from one letter to the longest, counted without the spaces round it", () => {
    expect(altTextProblem("a")).toBeUndefined();
    expect(altTextProblem(` ${"a".repeat(ALT_TEXT_MAX_LENGTH)} `)).toBeUndefined();
    expect(altTextProblem("a".repeat(ALT_TEXT_MAX_LENGTH + 1))).toBe("too_long");
  });
});

describe("where the files of an image are kept", () => {
  const id = "0b0e6f0c-5d3a-4a64-9a39-3f1c2d4e5f60";

  it("names each size by the image and the type it is in", () => {
    expect(variantKey(id, "thumb", "image/webp")).toBe(`media/${id}/thumb.webp`);
    expect(variantKey(id, "original", "image/jpeg")).toBe(`media/${id}/original.jpg`);
    expect(uploadKey("org-1", id)).toBe(`media/org-1/${id}/upload`);
  });

  it("makes keys the storage takes, and none that two images share", () => {
    const keys = [
      uploadKey("org-1", id),
      ...(["original", "large", "medium", "thumb"] as const).map((size) =>
        variantKey(id, size, "image/png"),
      ),
    ];
    expect(keys.every(isStorageKey)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
    expect(variantKey("other", "thumb", "image/png")).not.toBe(
      variantKey(id, "thumb", "image/png"),
    );
  });
});
