// What a Host is shown of the images of a placement.
import { describe, expect, it } from "vitest";
import { SHOWN_LINK_SECONDS } from "../../src";
import { LOGO, SAID, setUp } from "./images-memory";
import { HOST, OTHER_HOST, VOLUNTEER } from "./memory";

describe("listing the images of a placement", () => {
  it("shows nothing, and says it can be changed, for a new draft", async () => {
    const { images, placementId } = await setUp();
    expect(await images.list(HOST, placementId)).toEqual({
      outcome: "listed",
      photos: [],
      editable: true,
      uploadsAvailable: true,
    });
  });

  it("shows the logo and the photos, each with a thumbnail link for the owner", async () => {
    const { images, placementId, photo, sent } = await setUp();
    await images.finish(HOST, LOGO, { id: await sent(HOST, LOGO), ...SAID });
    const one = await sent(HOST, photo(1));
    await images.finish(HOST, photo(1), { id: one, ...SAID });
    const listed = await images.list(HOST, placementId);
    if (listed.outcome !== "listed") throw new Error(listed.outcome);
    expect(listed.logo).toMatchObject({
      kind: "logo",
      altText: "A team at work",
      thumbUrl: expect.stringContaining(`/thumb.jpg?for=${SHOWN_LINK_SECONDS}`),
    });
    expect(listed.photos).toHaveLength(1);
    expect(listed.photos[0]).toMatchObject({
      id: one,
      slot: 1,
      thumbUrl: `https://storage.example.test/shown/media/${one}/thumb.jpg?for=${SHOWN_LINK_SECONDS}`,
    });
  });

  it("still shows them once the placement is with Admin, as not to be changed", async () => {
    const { images, placementId, photo, sent, develop, shown } = await setUp();
    await images.finish(HOST, photo(), { id: await sent(HOST, photo()), ...SAID });
    await develop.submit(HOST, shown(placementId));
    const listed = await images.list(HOST, placementId);
    expect(listed).toMatchObject({ outcome: "listed", editable: false });
    expect(listed.outcome === "listed" && listed.photos).toHaveLength(1);
  });

  it("shows them without a link where no storage is set up", async () => {
    const { images, placementId, media } = await setUp({ storage: false });
    await media.repository.add({} as never, {
      id: "0b0e6f0c-5d3a-4a64-9a39-3f1c2d4e5f60",
      organisationId: "11111111-1111-4111-8111-111111111111",
      contentType: "image/png",
      width: 1,
      height: 1,
      altText: "Text",
      uploadedBy: HOST.userId,
      kind: "photo",
      placementId,
      slot: 1,
    });
    const listed = await images.list(HOST, placementId);
    expect(listed).toMatchObject({ uploadsAvailable: false });
    expect(listed.outcome === "listed" && listed.photos[0].thumbUrl).toBeUndefined();
  });

  it("shows none to someone who may not, or of a placement that is not theirs", async () => {
    const { images, placementId } = await setUp();
    expect(await images.list(undefined, placementId)).toEqual({ outcome: "denied" });
    expect(await images.list(VOLUNTEER, placementId)).toEqual({ outcome: "denied" });
    expect(await images.list(OTHER_HOST, placementId)).toEqual({ outcome: "none" });
    expect(await images.list(HOST, "nonsense")).toEqual({ outcome: "none" });
  });
});
