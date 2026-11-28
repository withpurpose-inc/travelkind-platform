// The official logo and the supplied fonts are used unchanged (D15).
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FONT_LOADER_FILE, readSource, webRoot } from "./css";

const sha256 = (file: string) =>
  createHash("sha256")
    .update(fs.readFileSync(path.join(webRoot, file)))
    .digest("hex");

// Checksums of the files in handoff/site-project/travelkind-homepage/dist.
const SUPPLIED: ReadonlyArray<readonly [string, string]> = [
  [
    "public/brand/travelkind-main-logo.png",
    "de995cae84d739bfb089f92513c430eed3b7771d51ee8e0d344760565ed00938",
  ],
  [
    "src/app/_fonts/BebasNeue-Bold.ttf",
    "b1c3911d6e4433be4bdbe132a4d972a37b8b4fdc08c1d667b78e3a3c73732f82",
  ],
  [
    "src/app/_fonts/BebasNeue-Book.ttf",
    "f6cefd459700a432020a2d1dbbde9957b38e256cec0d2f66517ace17905e65cd",
  ],
  [
    "src/app/_fonts/Bebas Neue - SIL Open Font License 1.1.pdf",
    "40871f053a9aa7cffa40b18dcaed7d9e139e4cee31168ac37d734f8d11dbd66f",
  ],
];

describe("brand files", () => {
  it.each(SUPPLIED)("%s is the supplied file", (file, checksum) => {
    expect(sha256(file)).toBe(checksum);
  });

  it("loads each weight of the wordmark from the matching file", () => {
    const loader = readSource(FONT_LOADER_FILE);
    expect(loader).toContain('{ path: "./_fonts/BebasNeue-Bold.ttf", weight: "700"');
    expect(loader).toContain('{ path: "./_fonts/BebasNeue-Book.ttf", weight: "300"');
  });
});
