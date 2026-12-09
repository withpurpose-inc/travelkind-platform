// @vitest-environment happy-dom
// What a Host checks before submitting: the page a volunteer would read.
import { currentForm, type Pictures, type PlacementStatus } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { services } from "./page-mocks";
import PreviewPlacement from "@/app/host/placements/[id]/preview/page";
import { hostCopy } from "@/features/host/copy";
import { placementsCopy } from "@/features/placements/copy";
import { held } from "../host/organisation";
import { hrefs, render, texts, buttonWith } from "../site/render";
import { requiredAnswers } from "../../../../tools/required-answers";
import { placed, WITH_PHOTO } from "./placement";

const form = currentForm("placement");
const { preview } = placementsCopy;
const OVERVIEW = {
  title: "Made-up placement",
  location: "Made-up town",
  delivery_mode: "remote",
  short_summary: "A made-up summary.",
};
const found = (status: PlacementStatus, answers = {}, pictures: Pictures = { photos: [] }) =>
  services.placements.own.mockResolvedValue({
    placement: placed(status, { answers: { ...OVERVIEW, ...answers } }),
    submissions: [],
    pictures,
  });
const shown = async () =>
  render(await PreviewPlacement({ params: Promise.resolve({ id: "p1" }) } as never));

beforeEach(() => {
  vi.resetAllMocks();
  services.wording.form.mockResolvedValue(form);
  services.placements.feeNote.mockResolvedValue("Made-up fee words.");
  services.organisations.own.mockResolvedValue({
    outcome: "found",
    organisation: { ...held("active"), details: { organisation_name: "Made-up Trust" } },
  });
});

describe("the preview of a placement", () => {
  it("shows the images as they are now", async () => {
    found("draft", {}, WITH_PHOTO);
    const page = await shown();
    expect(page.querySelector("img")?.getAttribute("src")).toBe("https://files.test/p.jpg");
  });

  it("opens with what and where it is, the way a volunteer would read it", async () => {
    found("draft");
    const page = await shown();
    expect(texts(page, "h1")).toEqual(["Made-up placement"]);
    expect(page.querySelector("header")?.textContent).toContain("PLC-007 · Made-up Trust");
    expect(texts(page, "header span.rounded-pill")).toEqual(["Made-up town", "Remote"]);
    expect(page.querySelector("header")?.textContent).toContain("A made-up summary.");
    expect(page.textContent).toContain(preview.intro);
    // What the opening said is not said again.
    expect(texts(page, "dt")).not.toContain("Short summary");
  });

  it("shows only the sections that are filled in, in the form's order, and no guidance", async () => {
    found("draft", { essential_skills: "Made-up skills", timing: "Next year" });
    const page = await shown();
    expect(
      texts(page, "main section h2, section h2").filter((each) => each !== preview.fee),
    ).toEqual(["Skills and eligibility", "Commitment"]);
    expect(texts(page, "dt")).toEqual(["Essential skills and experience", "Dates or availability"]);
    // Guidance and prompts are for the one filling the form in.
    for (const { wording } of form.sections) {
      if (wording.guidance) expect(page.textContent).not.toContain(wording.guidance);
    }
  });

  it("says what a volunteer is told about fees, with applying and saving not yet possible", async () => {
    found("draft");
    const page = await shown();
    const panel = [...page.querySelectorAll("section")].find(
      (each) => each.querySelector("h2")?.textContent === preview.fee,
    )!;
    expect(panel.textContent).toContain("Made-up fee words.");
    for (const words of [preview.apply, preview.save]) {
      expect(buttonWith(panel, words)?.hasAttribute("disabled")).toBe(true);
    }
  });

  it("names the host by what it is when the organisation has no name", async () => {
    found("draft");
    services.organisations.own.mockResolvedValue({
      outcome: "found",
      organisation: held("active"),
    });
    expect((await shown()).querySelector("header")?.textContent).toContain(
      `PLC-007 · ${hostCopy.unnamed}`,
    );
  });

  it("lists what is missing, each a way to its section, and does not offer to submit", async () => {
    found("draft");
    const page = await shown();
    const note = page.querySelector("[role=note]")!;
    expect(texts(note, "h2")).toEqual([preview.missing]);
    // Each question the form needs and the overview did not answer, in order.
    const needed = form.sections.flatMap(({ key, wording, fields }) =>
      fields
        .filter(
          ({ key: field, requiredFor }) =>
            requiredFor === "placement_submission" && !Object.hasOwn(OVERVIEW, field),
        )
        .map((field) => ({ section: key, label: field.wording.label, in: wording.label })),
    );
    expect(hrefs(note, "a")).toEqual(
      needed.map(({ section }) => `/host/placements/p1/edit#section-${section}`),
    );
    expect(texts(note, "li")).toEqual(
      needed.map(({ label, in: where }) => `${label} ${preview.missingIn} ${where}`),
    );
    expect(buttonWith(page, preview.submit)?.hasAttribute("disabled")).toBe(true);
  });

  it("offers to submit when nothing is missing, with the version it was shown", async () => {
    found("draft", requiredAnswers(form));
    const page = await shown();
    expect(page.querySelector("[role=note]")).toBeNull();
    expect(buttonWith(page, preview.submit)?.hasAttribute("disabled")).toBe(false);
    expect(page.querySelector<HTMLInputElement>('input[name="tk.record_version"]')?.value).toBe(
      "4",
    );
    expect(hrefs(page, "a")).toContain("/host/placements/p1/edit");
    expect(texts(page, "a")).toContain(preview.edit);
  });

  it.each(["changes_requested"] as const)(
    "offers to edit and submit a %s placement",
    async (status) => {
      found(status, requiredAnswers(form));
      const page = await shown();
      expect(texts(page, "a")).toContain(preview.edit);
      expect(buttonWith(page, preview.submit)).toBeDefined();
    },
  );

  it.each(["submitted", "under_review", "published", "archived"] as const)(
    "offers nothing to edit or submit for a %s placement, but the way to where it stands",
    async (status) => {
      found(status);
      const page = await shown();
      expect(texts(page, "a")).not.toContain(preview.edit);
      expect(buttonWith(page, preview.submit)).toBeUndefined();
      expect(page.querySelector("[role=note]")).toBeNull();
      expect(hrefs(page, "a")).toContain("/host/placements/p1");
    },
  );

  it("is no page for a placement that is not the Host's", async () => {
    services.placements.own.mockResolvedValue(undefined);
    await expect(shown()).rejects.toThrow("no such page");
    expect(services.placements.feeNote).not.toHaveBeenCalled();
  });
});
