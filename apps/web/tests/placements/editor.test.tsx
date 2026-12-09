// @vitest-environment happy-dom
// The page a placement is developed on.
import { currentForm, type PlacementStatus } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { services } from "./page-mocks";
import EditPlacement from "@/app/host/placements/[id]/edit/page";
import { formsCopy } from "@/features/forms/copy";
import { placementsCopy } from "@/features/placements/copy";
import { render, texts, tones } from "../site/render";
import { placed, sentIn } from "./placement";

const form = currentForm("placement");
const { editor } = placementsCopy;
const found = (status: PlacementStatus, submissions = [sentIn()], answers = {}) =>
  services.placements.own.mockResolvedValue({
    placement: placed(status, { answers: { title: "Made-up placement", ...answers } }),
    submissions,
  });
const shown = async () =>
  render(await EditPlacement({ params: Promise.resolve({ id: "p1" }) } as never));
const rail = (page: ParentNode) => page.querySelector(`nav[aria-label="${editor.sections}"]`);

beforeEach(() => {
  vi.resetAllMocks();
  services.wording.form.mockResolvedValue(form);
  services.placements.images.list.mockResolvedValue({
    outcome: "listed",
    photos: [],
    editable: true,
    uploadsAvailable: true,
  });
});

describe("developing a placement", () => {
  it("heads the form with the wireframe's words, what it is and when it was saved", async () => {
    found("draft", []);
    const page = await shown();
    expect(texts(page, "h1")).toEqual([editor.title]);
    expect(page.textContent).toContain("PLC-007 · Made-up placement");
    expect(page.textContent).toContain(`${editor.lastSaved} · 2 Jan 2030, 10:30`);
    expect(tones(page)[0]).toBe("neutral");
    expect(services.wording.form).toHaveBeenCalledWith("placement");
  });

  it("has every section in order, each sent with the version shown", async () => {
    found("draft", []);
    const page = await shown();
    expect(texts(page, "summary > span:first-child")).toEqual(
      form.sections.map(({ wording }, at) => formsCopy.section(at + 1, wording.label)),
    );
    const versions = [...page.querySelectorAll<HTMLInputElement>('[name="tk.record_version"]')];
    expect(versions.map(({ value }) => value)).toEqual(form.sections.map(() => "4"));
    expect(page.querySelector("details[open]")?.id).toBe("section-overview");
  });

  it("gives a way to each section, marked once it is complete", async () => {
    found("draft", [], {
      location: "Here",
      delivery_mode: "remote",
      short_summary: "A summary",
    });
    const page = await shown();
    const links = [...rail(page)!.querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      form.sections.map(({ key }) => `#section-${key}`),
    );
    expect(links[0].textContent).toContain(editor.done);
    expect(links[2].textContent).not.toContain(editor.done);
  });

  it("shows what TravelKind asked above the form, while changes are wanted", async () => {
    found("changes_requested", [sentIn({ messageToHost: "Say more.\nAnd why." })]);
    const note = (await shown()).querySelector("[role=note]")!;
    expect(texts(note, "h2")).toEqual([editor.requested]);
    expect(note.querySelector("p")?.textContent).toBe("Say more.\nAnd why.");
  });

  it.each([
    ["draft", "Left from before."],
    ["changes_requested", undefined],
  ] as const)("shows no such note for a %s with %j", async (status, messageToHost) => {
    found(status, [sentIn({ messageToHost })]);
    expect((await shown()).querySelector("[role=note]")).toBeNull();
  });

  it.each(["submitted", "under_review", "published", "archived"] as const)(
    "shows a %s placement to read, with nothing to send",
    async (status) => {
      found(status);
      const page = await shown();
      expect(page.textContent).toContain(editor.readOnly);
      expect(texts(page, "dd")[0]).toBe("Made-up placement");
      expect(page.querySelector("form, input, textarea")).toBeNull();
      expect(rail(page)).toBeNull();
    },
  );

  it("keeps the way to the preview in reach while it can be changed, saying what it shows", async () => {
    found("draft", []);
    const page = await shown();
    const link = [...page.querySelectorAll("a")].find((each) =>
      each.textContent?.includes(editor.preview),
    );
    expect(link?.getAttribute("href")).toBe("/host/placements/p1/preview");
    const hint = link!.parentElement!.querySelector("p")!;
    expect(hint.textContent).toContain(editor.previewHint);
    // The warning about typing is there to be shown when a section holds some.
    expect(hint.querySelector("span")?.textContent).toContain(editor.previewUnsaved);
    expect(hint.querySelector("span")?.className).toContain(
      "group-has-[[data-unsaved]]/editor:inline",
    );
  });

  it.each(["submitted", "published"] as const)(
    "has no preview link on a %s placement",
    async (status) => {
      found(status);
      expect(texts(await shown(), "a")).not.toContain(editor.preview);
    },
  );

  it("is no page for a placement that is not the Host's", async () => {
    services.placements.own.mockResolvedValue(undefined);
    await expect(shown()).rejects.toThrow("no such page");
    expect(services.wording.form).not.toHaveBeenCalled();
  });
});

describe("the images on the page", () => {
  it("are drawn in the section that holds them, and in no other", async () => {
    found("draft", []);
    const page = await shown();
    const sections = [...page.querySelectorAll("details")];
    const withImages = sections.filter((each) => each.querySelector("#images-heading"));
    expect(withImages.map(({ id }) => id)).toEqual(["section-organisation"]);
    expect(services.placements.images.list).toHaveBeenCalledWith(expect.anything(), "p1");
  });

  it.each(["denied", "none"])("are no page when they are %s to the Host", async (outcome) => {
    found("draft", []);
    services.placements.images.list.mockResolvedValue({ outcome });
    await expect(shown()).rejects.toThrow("no such page");
  });
});
