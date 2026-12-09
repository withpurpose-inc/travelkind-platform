// Reading and remaking images with sharp (libvips). The library is loaded when
// the first image is read, so a program that never reads one, such as the worker,
// does not load it.
import {
  UnreadableImageError,
  type ImageFacts,
  type ImageProcessor,
  type RenderedImage,
} from "@travelkind/core";

// EXIF orientations 5 to 8 turn the picture on its side.
const SIDEWAYS_FROM = 5;

type Sharp = typeof import("sharp").default;
type Format = keyof import("sharp").FormatEnum;

export type SharpSettings = Readonly<{
  // Pixels a decoder may be asked to open.
  maxPixels: number;
}>;

// Pictures made of pixels only. A vector image or a document is a program for a
// renderer to run, which no one who uploads a photograph needs.
const RASTER_FORMATS = new Set(["jpeg", "png", "webp", "gif", "avif", "heif", "tiff"]);

// The type a format is named by, as a browser names it.
const typeOf = (format: string) => `image/${format}`;

export function createSharpImageProcessor({ maxPixels }: SharpSettings): ImageProcessor {
  const library = async (): Promise<Sharp> => (await import("sharp")).default;
  const open = async (bytes: Uint8Array) =>
    (await library())(bytes, { limitInputPixels: maxPixels, failOn: "error" });

  async function read(bytes: Uint8Array) {
    try {
      const { format, width, height, orientation = 1 } = await (await open(bytes)).metadata();
      if (!format || !RASTER_FORMATS.has(format) || !width || !height) return undefined;
      const upright =
        orientation < SIDEWAYS_FROM ? { width, height } : { width: height, height: width };
      return { format: format as Format, ...upright };
    } catch {
      return undefined;
    }
  }

  async function inspect(bytes: Uint8Array): Promise<ImageFacts | undefined> {
    const found = await read(bytes);
    return found && { type: typeOf(found.format), width: found.width, height: found.height };
  }

  async function renderWidth(
    bytes: Uint8Array,
    format: Format,
    width: number | undefined,
  ): Promise<RenderedImage> {
    // Turned upright, which drops the note of it. Nothing else the image records
    // is kept but its colour profile, which the colours need.
    let image = (await open(bytes)).rotate().keepIccProfile();
    if (width) image = image.resize({ width, withoutEnlargement: true });
    const { data, info } = await image.toFormat(format).toBuffer({ resolveWithObject: true });
    return { width: info.width, height: info.height, bytes: new Uint8Array(data) };
  }

  return {
    inspect,
    async render(bytes, widths) {
      const found = await read(bytes);
      if (!found) throw new UnreadableImageError();
      return Promise.all(widths.map((width) => renderWidth(bytes, found.format, width)));
    },
  };
}
