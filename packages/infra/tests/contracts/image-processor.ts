// What every adapter of core's ImageProcessor must do.
import {
  MEDIA_TYPES,
  sniffMediaType,
  UnreadableImageError,
  type ImageProcessor,
  type MediaType,
} from "@travelkind/core";
import { expect } from "vitest";
import type { MadeType } from "../../src/adapters/images/sharp/fixtures";
import type { ContractCase } from "./contract";

export type ImageSubject = Readonly<{
  processor: ImageProcessor;
  // The pixels the processor was allowed.
  maxPixels: number;
  // A picture of the size, in the type, as a camera or an editor might save it.
  image: (
    type: MadeType,
    width: number,
    height: number,
    made?: Readonly<{ orientation?: number; located?: boolean }>,
  ) => Promise<Uint8Array>;
  // What an image records besides its picture.
  recorded: (
    bytes: Uint8Array,
  ) => Promise<Readonly<{ exif: boolean; xmp: boolean; iptc: boolean; orientation?: number }>>;
}>;

const TYPES = Object.keys(MEDIA_TYPES) as MediaType[];
const TEXT = new TextEncoder();

const NOT_IMAGES: ReadonlyArray<readonly [string, Uint8Array]> = [
  ["text", TEXT.encode("not an image at all")],
  ["a vector image", TEXT.encode("<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9'/>")],
  ["nothing", new Uint8Array()],
];

// A file that starts as an image does and then stops.
const cutShort = (bytes: Uint8Array) => bytes.slice(0, 40);

export const IMAGE_CASES: ReadonlyArray<ContractCase<ImageSubject>> = [
  {
    name: "reads the type and size of each type it takes",
    async run({ processor, image }) {
      for (const type of TYPES) {
        expect(await processor.inspect(await image(type, 100, 50))).toEqual({
          type,
          width: 100,
          height: 50,
        });
      }
    },
  },
  {
    name: "names the type of an image it reads that the app does not take",
    async run({ processor, image }) {
      expect(await processor.inspect(await image("image/gif", 20, 10))).toEqual({
        type: "image/gif",
        width: 20,
        height: 10,
      });
    },
  },
  {
    name: "reads the size as a person sees it, a picture lying on its side upright",
    async run({ processor, image }) {
      const sideways = await image("image/jpeg", 100, 50, { orientation: 6 });
      expect(await processor.inspect(sideways)).toEqual({
        type: "image/jpeg",
        width: 50,
        height: 100,
      });
    },
  },
  {
    name: "reads nothing from what is not an image, or is not all there",
    async run({ processor, image }) {
      for (const [, bytes] of NOT_IMAGES) expect(await processor.inspect(bytes)).toBeUndefined();
      for (const type of TYPES) {
        expect(await processor.inspect(cutShort(await image(type, 100, 50)))).toBeUndefined();
      }
    },
  },
  {
    name: "reads nothing from an image of more pixels than it was allowed",
    async run({ processor, image, maxPixels }) {
      const side = Math.floor(Math.sqrt(maxPixels));
      expect(await processor.inspect(await image("image/png", side, side))).toBeDefined();
      expect(await processor.inspect(await image("image/png", side + 1, side + 1))).toBeUndefined();
    },
  },
  {
    name: "makes each width asked, in the order asked, never larger than the image",
    async run({ processor, image }) {
      const rendered = await processor.render(await image("image/png", 100, 50), [
        undefined,
        80,
        40,
        1000,
      ]);
      expect(rendered.map(({ width, height }) => [width, height])).toEqual([
        [100, 50],
        [80, 40],
        [40, 20],
        [100, 50],
      ]);
    },
  },
  {
    name: "makes images that are what they say, in the type the image has",
    async run({ processor, image }) {
      for (const type of TYPES) {
        const [original, small] = await processor.render(await image(type, 100, 50), [
          undefined,
          40,
        ]);
        for (const made of [original, small]) expect(sniffMediaType(made.bytes)).toBe(type);
        expect(await processor.inspect(small.bytes)).toEqual({ type, width: 40, height: 20 });
      }
    },
  },
  {
    name: "leaves out what an image records of where and how it was taken",
    async run({ processor, image, recorded }) {
      const given = await image("image/jpeg", 100, 50, { located: true });
      expect((await recorded(given)).exif).toBe(true);
      for (const { bytes } of await processor.render(given, [undefined, 40])) {
        expect(await recorded(bytes)).toMatchObject({ exif: false, xmp: false, iptc: false });
      }
    },
  },
  {
    name: "turns a picture lying on its side upright, and drops the note of it",
    async run({ processor, image, recorded }) {
      const sideways = await image("image/jpeg", 100, 50, { orientation: 6 });
      const [original, small] = await processor.render(sideways, [undefined, 25]);
      expect([original.width, original.height]).toEqual([50, 100]);
      expect([small.width, small.height]).toEqual([25, 50]);
      expect((await recorded(original.bytes)).orientation).toBeUndefined();
    },
  },
  {
    name: "does not change the bytes it is given",
    async run({ processor, image }) {
      const given = await image("image/jpeg", 100, 50, { located: true });
      const before = [...given];
      await processor.render(given, [undefined, 40]);
      await processor.inspect(given);
      expect([...given]).toEqual(before);
    },
  },
  {
    name: "refuses to make anything of what is not an image it can read",
    async run({ processor, image }) {
      const unreadable = [
        ...NOT_IMAGES.map(([, bytes]) => bytes),
        cutShort(await image("image/jpeg", 100, 50)),
      ];
      for (const bytes of unreadable) {
        await expect(processor.render(bytes, [undefined])).rejects.toBeInstanceOf(
          UnreadableImageError,
        );
      }
    },
  },
];
