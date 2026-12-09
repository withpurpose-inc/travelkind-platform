// Reading and remaking the images people upload, through whichever library does
// it. What is allowed is for core/src/media to say: this does the work.
// What a decoder makes of the bytes, which is not always what they claim to be.
// The type is the one it names, such as "image/gif", whether or not the app takes
// it: that is for core/src/media to say.
export type ImageFacts = Readonly<{ type: string; width: number; height: number }>;

export type RenderedImage = Readonly<{ width: number; height: number; bytes: Uint8Array }>;

export class UnreadableImageError extends Error {
  constructor() {
    super("The image could not be read");
    this.name = "UnreadableImageError";
  }
}

export interface ImageProcessor {
  // The image as a decoder reads it, its size as it is shown, turned upright. Or
  // nothing for what it cannot read, or for more pixels than the processor was
  // allowed. Never throws for a file that is not an image.
  inspect(bytes: Uint8Array): Promise<ImageFacts | undefined>;
  // The image of each width, in the order asked, upright and with no metadata,
  // in the type it has. A width of nothing keeps the size; one wider than the
  // image is not made larger. Rejects with UnreadableImageError for a file that
  // is not an image it can read, or is over the pixels it was allowed.
  render(
    bytes: Uint8Array,
    widths: ReadonlyArray<number | undefined>,
  ): Promise<ReadonlyArray<RenderedImage>>;
}
