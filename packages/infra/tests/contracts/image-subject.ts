// The sharp processor as the contract's subject, with images made by the same library.
import type { ImageProcessor } from "@travelkind/core";
import { makeImage, recordedIn } from "../../src/adapters/images/sharp/fixtures";
import type { ImageSubject } from "./image-processor";

// Few enough that the contract can make an image over it cheaply.
export const MAX_PIXELS = 10_000;

export const imageSubject = (processor: ImageProcessor): ImageSubject => ({
  processor,
  maxPixels: MAX_PIXELS,
  image: makeImage,
  recorded: recordedIn,
});
