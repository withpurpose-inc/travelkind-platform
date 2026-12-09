// @vitest-environment happy-dom
// The images of a placement as the editor draws them, and what each form does.
import type { PlacementImages, ShownImage } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { placementsCopy } from "@/features/placements/copy";
import type { PlacementImageActions } from "@/features/placements/image-state";
import { ImageSection } from "@/features/placements/images/image-section";
import { click, put, render, texts } from "../site/render";

const { images } = placementsCopy;
const shown = (more: Partial<ShownImage> & { id: string; kind: "logo" | "photo" }) =>
  ({
    organisationId: "o1",
    contentType: "image/png",
    width: 320,
    height: 200,
    altText: "A team at work",
    thumbUrl: `https://storage.example.test/${more.id}.png`,
    ...more,
  }) as ShownImage;
const LISTED: PlacementImages = {
  outcome: "listed",
  logo: shown({ id: "l1", kind: "logo", altText: "The logo" }),
  photos: [shown({ id: "p1", kind: "photo", slot: 2, altText: "The second" } as never)],
  editable: true,
  uploadsAvailable: true,
};

const actions = () => ({
  upload: vi.fn(async () => ({ saved: true })),
  describe: vi.fn(async () => ({ saved: true })),
  remove: vi.fn(async () => ({ saved: true })),
  start: vi.fn(),
  finish: vi.fn(),
});
const draw = (listed: Partial<PlacementImages>, given = actions()) =>
  render(
    <ImageSection
      placementId="pl1"
      listed={{ ...LISTED, ...listed }}
      actions={given as unknown as PlacementImageActions}
    />,
  );
const slot = (page: HTMLElement, name: string) =>
  [...page.querySelectorAll("section")].find(
    (each) => each.querySelector("h3")?.textContent === name,
  )!;

describe("the images of a placement", () => {
  it("has the logo and the two photos, each with what it is of and what it shows", async () => {
    const page = await draw({});
    expect(texts(page, "section h3")).toEqual([
      images.slots.logo,
      images.slots[1],
      images.slots[2],
    ]);
    const logo = slot(page, images.slots.logo).querySelector("img")!;
    expect(logo.getAttribute("src")).toBe("https://storage.example.test/l1.png");
    expect(logo.getAttribute("alt")).toBe("The logo");
    expect(slot(page, images.slots[1]).querySelector("img")).toBeNull();
    expect(slot(page, images.slots[1]).textContent).toContain(images.empty);
    // A photo is where its place says, whatever order it comes in.
    expect(slot(page, images.slots[2]).querySelector("img")?.getAttribute("alt")).toBe(
      "The second",
    );
  });

  it("offers to upload where there is none, and to replace, describe and remove where there is", async () => {
    const page = await draw({});
    const buttons = (name: string) =>
      [...slot(page, name).querySelectorAll("button")].map((button) => button.textContent);
    expect(buttons(images.slots[1])).toEqual([images.upload]);
    expect(buttons(images.slots.logo)).toEqual([images.saveText, images.remove, images.replace]);
  });

  it("shows the description as text, and changes nothing, once the placement is with TravelKind", async () => {
    const page = await draw({ editable: false });
    expect(slot(page, images.slots.logo).textContent).toContain("The logo");
    expect(page.querySelectorAll("form")).toHaveLength(0);
    expect(page.textContent).toContain(images.locked);
    expect(page.querySelectorAll("img")).toHaveLength(2);
  });

  it("takes none in, and says so, where no storage is set up", async () => {
    const page = await draw({ uploadsAvailable: false, logo: undefined, photos: [] });
    expect(page.querySelectorAll("form")).toHaveLength(0);
    expect(page.textContent).toContain(images.unavailable);
    expect(page.textContent).not.toContain(images.locked);
    // Where nothing can be taken in, whether it could be changed is not the
    // thing to say.
    const both = await draw({ uploadsAvailable: false, editable: false });
    expect(both.textContent).toContain(images.unavailable);
    expect(both.textContent).not.toContain(images.locked);
  });

  it("shows the description alone when there is no link to show the picture by", async () => {
    const page = await draw({ logo: shown({ id: "l1", kind: "logo", thumbUrl: undefined }) });
    expect(slot(page, images.slots.logo).querySelector("img")).toBeNull();
    expect(
      slot(page, images.slots.logo).querySelector<HTMLInputElement>("input[name=altText]")?.value,
    ).toBe("A team at work");
  });
});

describe("the forms of an image", () => {
  it("rewrites the description of the image in its place, and says it is saved", async () => {
    const given = actions();
    const page = await draw({}, given);
    const logo = slot(page, images.slots.logo);
    await put(logo.querySelectorAll('input[name="altText"]')[0], "New words");
    await click(
      [...logo.querySelectorAll("button")].find((b) => b.textContent === images.saveText)!,
    );
    expect(given.describe).toHaveBeenCalledWith(
      "pl1",
      "logo",
      expect.anything(),
      expect.any(FormData),
    );
    const form = (given.describe.mock.calls[0] as unknown as unknown[])[3] as FormData;
    expect(form.get("altText")).toBe("New words");
    expect(texts(logo, "[role=status]")).toEqual([images.saved]);
  });

  it("keeps what was typed and says what is wrong with a description", async () => {
    const given = actions();
    given.describe.mockResolvedValue({ problem: "altText_missing", altText: "" } as never);
    const page = await draw({}, given);
    const logo = slot(page, images.slots.logo);
    await click(
      [...logo.querySelectorAll("button")].find((b) => b.textContent === images.saveText)!,
    );
    expect(texts(logo, "[role=alert]")).toEqual([images.problems.altText_missing]);
    expect(logo.querySelector('input[name="altText"]')?.getAttribute("aria-invalid")).toBe("true");
  });

  it("removes the image in the place it is shown in, and says what happened", async () => {
    const given = actions();
    const page = await draw({}, given);
    const photo = slot(page, images.slots[2]);
    await click(
      [...photo.querySelectorAll("button")].find((b) => b.textContent === images.remove)!,
    );
    expect(given.remove).toHaveBeenCalledWith("pl1", 2, expect.anything(), expect.any(FormData));
    expect(texts(photo, "[role=status]")).toEqual([images.saved]);
  });

  it("says why an image could not be removed", async () => {
    const given = actions();
    given.remove.mockResolvedValue({ problem: "locked" } as never);
    const page = await draw({}, given);
    const logo = slot(page, images.slots.logo);
    await click([...logo.querySelectorAll("button")].find((b) => b.textContent === images.remove)!);
    expect(texts(logo, "[role=alert]")).toEqual([images.problems.locked]);
  });

  it("sends to the page's actions with the placement and the place of its own form", async () => {
    const given = actions();
    const page = await draw({}, given);
    const photo = slot(page, images.slots[1]);
    // No script path here: a form sent with no file goes to the server's upload.
    await click(photo.querySelector('button[type="submit"]')!);
    expect(given.upload).toHaveBeenCalledWith("pl1", 1, expect.anything(), expect.any(FormData));
  });
});
