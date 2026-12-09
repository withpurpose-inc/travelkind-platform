// An image processor broken in one way each, to prove the contract notices.
import type { ImageProcessor } from "@travelkind/core";
import { createSharpImageProcessor } from "../../../src/adapters/images/sharp";
import type { Create } from "../contract";
import { imageSubject, MAX_PIXELS } from "../image-subject";
import type { ImageSubject } from "../image-processor";

// The real processor with some of what it does changed.
const broken =
  (
    change: (real: ImageProcessor) => Partial<ImageProcessor>,
    pixels = MAX_PIXELS,
  ): Create<ImageSubject> =>
  async () => {
    const real = createSharpImageProcessor({ maxPixels: pixels });
    return { subject: { ...imageSubject(real), processor: { ...real, ...change(real) } } };
  };

export const BROKEN_IMAGES: Readonly<Record<string, Create<ImageSubject>>> = {
  "reads the type and size of each type it takes": broken((real) => ({
    inspect: async (bytes) => {
      const facts = await real.inspect(bytes);
      return facts && { ...facts, type: "image/jpeg" };
    },
  })),
  "names the type of an image it reads that the app does not take": broken((real) => ({
    inspect: async (bytes) => {
      const facts = await real.inspect(bytes);
      return facts && { ...facts, type: facts.type === "image/gif" ? "image/png" : facts.type };
    },
  })),
  "reads the size as a person sees it, a picture lying on its side upright": broken((real) => ({
    inspect: async (bytes) => {
      const facts = await real.inspect(bytes);
      return facts && { ...facts, width: facts.height, height: facts.width };
    },
  })),
  "reads nothing from what is not an image, or is not all there": broken((real) => ({
    inspect: async (bytes) =>
      (await real.inspect(bytes)) ?? { type: "image/png", width: 1, height: 1 },
  })),
  "reads nothing from an image of more pixels than it was allowed": broken(() => ({}), 1_000_000),
  "makes each width asked, in the order asked, never larger than the image": broken((real) => ({
    render: async (bytes, widths) => [...(await real.render(bytes, widths))].reverse(),
  })),
  "makes images that are what they say, in the type the image has": broken((real) => ({
    render: async (bytes, widths) =>
      (await real.render(bytes, widths)).map((made) => ({ ...made, bytes: made.bytes.slice(1) })),
  })),
  "leaves out what an image records of where and how it was taken": broken((real) => ({
    // Remakes the size but hands back the file as given, with all it records.
    render: async (bytes, widths) =>
      (await real.render(bytes, widths)).map((made) => ({ ...made, bytes })),
  })),
  "turns a picture lying on its side upright, and drops the note of it": broken((real) => ({
    render: async (bytes, widths) =>
      (await real.render(bytes, widths)).map((made) => ({
        ...made,
        width: made.height,
        height: made.width,
      })),
  })),
  "does not change the bytes it is given": broken((real) => ({
    render: async (bytes, widths) => {
      const made = await real.render(bytes, widths);
      bytes[0] = 0;
      return made;
    },
  })),
  "refuses to make anything of what is not an image it can read": broken((real) => ({
    render: async (bytes, widths) => real.render(bytes, widths).catch(() => []),
  })),
};
