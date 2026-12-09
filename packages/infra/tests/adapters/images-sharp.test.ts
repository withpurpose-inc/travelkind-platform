// The sharp processor meets the contract, and the contract fails without it.
import { describe, expect, it } from "vitest";
import { createSharpImageProcessor } from "../../src/adapters/images/sharp";
import { BROKEN_IMAGES } from "../contracts/broken/image-processor";
import { describeBroken, describeContract } from "../contracts/contract";
import { IMAGE_CASES } from "../contracts/image-processor";
import { imageSubject, MAX_PIXELS } from "../contracts/image-subject";

describeContract("the sharp image processor", IMAGE_CASES, async () => ({
  subject: imageSubject(createSharpImageProcessor({ maxPixels: MAX_PIXELS })),
}));

describeBroken("image processor", IMAGE_CASES, BROKEN_IMAGES);

describe("the sharp image processor", () => {
  it("keeps up with several images at once, each as it was", async () => {
    const processor = createSharpImageProcessor({ maxPixels: MAX_PIXELS });
    const subject = imageSubject(processor);
    const given = await Promise.all(
      [20, 40, 60, 80].map((width) => subject.image("image/webp", width, 10)),
    );
    const widths = await Promise.all(given.map((bytes) => processor.inspect(bytes)));
    expect(widths.map((facts) => facts?.width)).toEqual([20, 40, 60, 80]);
  });
});
