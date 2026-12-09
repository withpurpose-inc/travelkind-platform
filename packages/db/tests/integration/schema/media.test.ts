// What the database itself refuses of images (docs/03 §2).
import { ALT_TEXT_MAX_LENGTH } from "@travelkind/core";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { placementMedia } from "../../../src/schema/media";
import { addMedia } from "./media-rows";
import { migratedDatabase } from "./migrated";
import { addOrganisation } from "./organisation-rows";
import { addPlacement } from "./placement-rows";

const database = migratedDatabase();

// What the database says to adding an image: the constraint that refused it, or
// that it was accepted.
type Values = Parameters<typeof addMedia>[1];
const adding = (values: Values) => database.refusal((session) => addMedia(session, values));

const REFUSED = {
  kind: "placement_media_kind_known",
  type: "placement_media_type_known",
  placed: "placement_media_placed_as_its_kind",
  sized: "placement_media_sized",
  described: "placement_media_described",
  slot: "placement_media_one_photo_per_slot",
  logo: "placement_media_one_logo",
  own: "placement_media_placement_own",
};

// An organisation with a placement, and a person to give images.
async function setUp() {
  const { id: uploadedBy } = await database.addUser();
  const placement = await database.write(addPlacement);
  const { organisationId } = placement;
  return {
    uploadedBy,
    organisationId,
    placementId: placement.id,
    photo: (slot?: number, placementId: string | null = placement.id): Values => ({
      kind: "photo",
      organisationId,
      uploadedBy,
      placementId,
      slot,
    }),
    logo: (extra: Partial<Values> = {}): Values => ({
      kind: "logo",
      organisationId,
      uploadedBy,
      ...extra,
    }),
  };
}

describe("a photo of a placement", () => {
  it.each([1, 2])("is kept in place %i", async (slot) => {
    const { photo } = await setUp();
    expect(await adding(photo(slot))).toBe("accepted");
  });

  it.each([0, 3, -1])("is refused a place that is not one of the two, %i", async (slot) => {
    const { photo } = await setUp();
    expect(await adding(photo(slot))).toBe(REFUSED.placed);
  });

  it("is refused without a place, or without a placement", async () => {
    const { photo } = await setUp();
    expect(await adding(photo(undefined))).toBe(REFUSED.placed);
    expect(await adding(photo(1, null))).toBe(REFUSED.placed);
  });

  it("takes one to a place, and another in the other place", async () => {
    const { photo } = await setUp();
    expect(await adding(photo(1))).toBe("accepted");
    expect(await adding(photo(1))).toBe(REFUSED.slot);
    expect(await adding(photo(2))).toBe("accepted");
  });

  it("is of a placement of the same organisation", async () => {
    const { photo } = await setUp();
    const other = await database.write((session) => addOrganisation(session));
    expect(await adding({ ...photo(1), organisationId: other.id })).toBe(REFUSED.own);
  });
});

describe("a logo", () => {
  it("belongs to the organisation, with no placement and no place", async () => {
    const { logo, organisationId } = await setUp();
    expect(await adding(logo())).toBe("accepted");
    const [stored] = await database.write((session) =>
      session
        .select()
        .from(placementMedia)
        .where(eq(placementMedia.organisationId, organisationId)),
    );
    expect(stored).toMatchObject({ kind: "logo", placementId: null, slot: null });
  });

  it("is refused a placement or a place", async () => {
    const { logo, placementId } = await setUp();
    expect(await adding(logo({ placementId }))).toBe(REFUSED.placed);
    expect(await adding(logo({ slot: 1 }))).toBe(REFUSED.placed);
  });

  it("is one to an organisation, and each organisation has its own", async () => {
    const { logo } = await setUp();
    expect(await adding(logo())).toBe("accepted");
    expect(await adding(logo())).toBe(REFUSED.logo);
    const other = await database.write((session) => addOrganisation(session));
    expect(await adding(logo({ organisationId: other.id }))).toBe("accepted");
  });
});

describe("any image", () => {
  it("is of a kind and a type the app knows", async () => {
    const { logo } = await setUp();
    expect(await adding(logo({ kind: "video" as "logo" }))).toBe(REFUSED.kind);
    expect(await adding(logo({ contentType: "image/gif" as "image/png" }))).toBe(REFUSED.type);
  });

  it.each([
    ["width", 0],
    ["width", -5],
    ["height", 0],
  ])("has a size above nothing: %s %i", async (name, value) => {
    const { logo } = await setUp();
    expect(await adding(logo({ [name]: value }))).toBe(REFUSED.sized);
  });

  it("has alt text of some letters and no more than the longest", async () => {
    const { logo } = await setUp();
    expect(await adding(logo({ altText: "   " }))).toBe(REFUSED.described);
    expect(await adding(logo({ altText: "a".repeat(ALT_TEXT_MAX_LENGTH + 1) }))).toBe(
      REFUSED.described,
    );
    expect(await adding(logo({ altText: "a".repeat(ALT_TEXT_MAX_LENGTH) }))).toBe("accepted");
  });
});
