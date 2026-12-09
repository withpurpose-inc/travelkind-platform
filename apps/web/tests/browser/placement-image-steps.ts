// What the browser tests of the images of a placement share: choosing a file, and
// the places the images go in the editor.
import { deflateSync, crc32 } from "node:zlib";
import type { Locator, Page } from "@playwright/test";
import { currentForm } from "@travelkind/core";
import { formsCopy } from "../../src/features/forms/copy";
import { placementsCopy } from "../../src/features/placements/copy";
import { expect } from "./account";

const { images } = placementsCopy;
export { images };
const { sections } = currentForm("placement");
const at = sections.findIndex(({ key }) => key === "organisation");
const LABEL = sections[at].wording.label;

// A one-pixel PNG, which is enough to be an image.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
export const file = (name = "team.png", type = "image/png", body: Buffer = PNG) => ({
  name,
  mimeType: type,
  buffer: body,
});

// The section that holds the images, open.
export async function imagesOf(page: Page) {
  const section = page.getByRole("main").locator("details", {
    has: page.locator("summary", { hasText: formsCopy.section(at + 1, LABEL) }),
  });
  // Open already: what the app draws beside the questions is.
  await expect(section).toHaveAttribute("open", "");
  return section;
}
export const slot = (section: Locator, name: string) =>
  section.locator("section", {
    has: section.page().getByRole("heading", { name, exact: true }),
  });

export async function add(place: Locator, upload: ReturnType<typeof file>, alt = "A team at work") {
  // Where there is an image already, replacing it is shut until asked for.
  const shut = place.locator("details:not([open]) > summary");
  if ((await shut.count()) > 0) await shut.click();
  await place.locator('input[type="file"]').setInputFiles(upload);
  await place.getByLabel(images.altText).last().fill(alt);
  await place.getByLabel(images.permission).check();
  await place.locator('button[type="submit"]').last().click();
}

const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, sum]);
};

// A plain picture of the size given, made here so that a test can be of an image
// large enough to be kept in more than one size.
export function picture(width: number, height: number, name = "picture.png") {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0x7a)]);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return file(name, "image/png", png);
}
