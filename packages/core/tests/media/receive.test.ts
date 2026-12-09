// Taking in a file that came to the server in a form, not to the storage.
import { describe, expect, it, vi } from "vitest";
import { MAX_MEDIA_BYTES, receiveUpload, variantKey } from "../../src";
import { bytes, mediaWork, picture } from "./memory";

const ORG = "11111111-1111-4111-8111-111111111111";
const ID = "0b0e6f0c-5d3a-4a64-9a39-3f1c2d4e5f60";
const SIZES = (["original", "large", "medium", "thumb"] as const).map((size) =>
  variantKey(ID, size, "image/jpeg"),
);

describe("receiving a file that came to the server", () => {
  const received = (
    work: ReturnType<typeof mediaWork>["work"],
    file: Uint8Array,
    type = "image/jpeg",
  ) => receiveUpload(work, { organisationId: ORG, contentType: type, bytes: file });

  it("keeps it in each size under the ID it was given, and leaves no upload", async () => {
    const { work, keys } = mediaWork();
    expect(await received(work, picture("image/jpeg", 40, 20))).toEqual({
      id: ID,
      outcome: "finished",
      contentType: "image/jpeg",
      width: 40,
      height: 20,
    });
    expect(keys()).toEqual([...SIZES].sort());
  });

  it.each([
    ["an empty file", bytes(), "image/jpeg", "empty"],
    ["a type that is not taken", picture("image/jpeg"), "image/gif", "unsupported_type"],
    [
      "a file that is not what it says",
      bytes(...[..."<b>hi</b>"].map((c) => c.charCodeAt(0))),
      "image/jpeg",
      "unsupported_type",
    ],
    ["a PNG that says it is a JPEG", picture("image/png"), "image/jpeg", "mismatched_type"],
  ])("refuses %s, and keeps nothing", async (_, file, type, problem) => {
    const { work, keys } = mediaWork();
    expect(await received(work, file, type)).toEqual({ outcome: "refused", problem });
    expect(keys()).toEqual([]);
  });

  it("refuses a file over the limit before writing any of it", async () => {
    const { work, storage } = mediaWork();
    const write = vi.spyOn(storage, "write");
    const big = new Uint8Array(MAX_MEDIA_BYTES + 1);
    expect(await received(work, big)).toEqual({ outcome: "refused", problem: "too_large" });
    expect(write).not.toHaveBeenCalled();
  });
});
