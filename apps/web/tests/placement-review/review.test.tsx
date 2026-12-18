// @vitest-environment happy-dom
// A submitted placement as Admin reviews it.
import { currentForm, type Pictures, type PlacementStatus } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { services } from "./mocks";
import ReviewPlacement from "@/app/admin/placements/[id]/page";
import { directoryCopy } from "@/features/directory/copy";
import { hostCopy } from "@/features/host/copy";
import { reviewCopy } from "@/features/placement-review/copy";
import { placementsCopy } from "@/features/placements/copy";
import { requiredAnswers } from "../../../../tools/required-answers";
import { hrefs, render, texts, buttonWith } from "../site/render";
import { placed, sentIn, WITH_PHOTO } from "../placements/placement";

const form = currentForm("placement");
const { review } = reviewCopy;
const SENT = { ...requiredAnswers(form), title: "Sent in" };
const found = (
  status: PlacementStatus,
  submissions = [sentIn({ answers: SENT })],
  changes = {},
  pictures: Pictures = { photos: [] },
) =>
  services.placements.forReview.mockResolvedValue({
    placement: placed(status, { answers: { title: "Edited since" }, ...changes }),
    submissions,
    pictures,
  });
const shown = async () =>
  render(await ReviewPlacement({ params: Promise.resolve({ id: "p1" }) } as never));

beforeEach(() => {
  vi.resetAllMocks();
  services.forms.form.mockResolvedValue(form);
  services.directory.organisations.named.mockResolvedValue([
    { id: "o1", details: { organisation_name: "Made-up Trust" } },
  ]);
});

describe("the review of a placement", () => {
  it("shows the images that were sent in", async () => {
    found("submitted", undefined, {}, WITH_PHOTO);
    const page = await shown();
    expect(page.querySelector("img")?.alt).toBe("About photo");
  });

  it("shows what was sent in, whatever has been saved since, with its host and where it stands", async () => {
    found("submitted");
    const page = await shown();
    expect(texts(page, "h1")).toEqual(["Sent in"]);
    expect(page.querySelector("header")?.textContent).toContain("PLC-007 · Made-up Trust");
    expect(page.textContent).not.toContain("Edited since");
    expect(page.textContent).toContain(review.intro);
    expect(page.textContent).toContain(placementsCopy.statuses.submitted);
    expect(page.querySelector("header")?.previousElementSibling?.textContent).toContain(
      review.back,
    );
    // Every section that was answered, which no volunteer's page says more of.
    expect(texts(page, "main section h2, section h2")).toContain("Need and contribution");
    expect(services.directory.organisations.named).toHaveBeenCalledWith(expect.anything(), ["o1"]);
  });

  it("has no panel of fees, which is a volunteer's", async () => {
    found("submitted");
    expect(texts(await shown(), "h2")).not.toContain(placementsCopy.preview.fee);
  });

  it("names a host with no name as Admin's pages do, not as the Host would", async () => {
    found("submitted");
    services.directory.organisations.named.mockResolvedValue([]);
    const header = (await shown()).querySelector("header")?.textContent;
    expect(header).toContain(directoryCopy.organisations.unnamed);
    expect(header).not.toContain(hostCopy.unnamed);
  });

  it.each(["submitted", "under_review"] as const)(
    "offers the three decisions on a %s placement, as the version shown",
    async (status) => {
      found(status);
      const page = await shown();
      for (const words of [review.approve, review.requestChanges, review.saveNote]) {
        expect(buttonWith(page, words)).toBeDefined();
      }
      expect(page.querySelector<HTMLInputElement>('input[name="tk.record_version"]')?.value).toBe(
        "4",
      );
      expect(page.textContent).not.toContain(review.closed);
    },
  );

  it("fills the boxes with what was saved of the latest submission", async () => {
    found("under_review", [
      sentIn({ answers: SENT, internalNote: "Kept.", messageToHost: "Draft." }),
    ]);
    const page = await shown();
    expect(page.querySelector<HTMLTextAreaElement>('textarea[name="note"]')?.value).toBe("Kept.");
    expect(page.querySelector<HTMLTextAreaElement>('textarea[name="message"]')?.value).toBe(
      "Draft.",
    );
  });

  it.each(["changes_requested", "published", "archived"] as const)(
    "offers no decision on a %s placement, and says so",
    async (status) => {
      found(status);
      const page = await shown();
      expect(buttonWith(page, review.approve)).toBeUndefined();
      expect(page.textContent).toContain(review.closed);
    },
  );

  it.each(["published", "draft", "submitted", "changes_requested"] as const)(
    "offers to take a live %s placement down, as it was shown",
    async (status) => {
      found(status, [sentIn({ answers: SENT })], { publishedSubmissionId: "s1", slug: "a-7" });
      const page = await shown();
      expect(buttonWith(page, review.takeDown)).toBeDefined();
      const version = page.querySelector<HTMLInputElement>('input[name="tk.record_version"]');
      expect(version?.value).toBe("4");
    },
  );

  it.each([
    ["archived", { publishedSubmissionId: "s1", slug: "a-7" }],
    ["submitted", {}],
  ] as const)("offers no take-down of a %s placement that is not live", async (status, more) => {
    found(status, [sentIn({ answers: SENT })], more);
    expect(buttonWith(await shown(), review.takeDown)).toBeUndefined();
  });

  it("sets what was decided apart: the message the Host has, and the note that stayed", async () => {
    found("changes_requested", [
      sentIn({
        answers: SENT,
        decision: "changes_requested",
        decidedAt: new Date("2030-01-03T09:00:00Z"),
        messageToHost: "Say more.",
        internalNote: "Weak need.",
      }),
    ]);
    const page = await shown();
    const outcome = [...page.querySelectorAll("section")].find(
      (each) => each.querySelector("h2")?.textContent === review.outcome,
    )!;
    expect(outcome.textContent).toContain(review.decisions.changes_requested);
    expect(outcome.textContent).toContain("3 Jan 2030, 09:00");
    expect(texts(outcome, "h4")).toEqual([review.messageSeen, review.noteOnly]);
    expect(texts(outcome, "h4 + p")).toEqual(["Say more.", "Weak need."]);
    // The note is on a sunken box, as in the form; the message is not.
    const [message, note] = [...outcome.querySelectorAll("h4")].map((each) => each.parentElement);
    expect(note?.className).toContain("bg-sunken");
    expect(message?.className).not.toContain("bg-sunken");
  });

  it("shows no outcome before a decision, and lists the history", async () => {
    found("submitted");
    const page = await shown();
    expect(texts(page, "h2")).not.toContain(review.outcome);
    expect(texts(page, "section h2")).toContain(review.history);
    expect(texts(page, "ol li p")).toEqual([placementsCopy.progress.events.submitted]);
  });

  it("is no page for a draft, nor for what is not there", async () => {
    found("draft");
    await expect(shown()).rejects.toThrow("no such page");
    services.placements.forReview.mockResolvedValue(undefined);
    await expect(shown()).rejects.toThrow("no such page");
    expect(services.forms.form).not.toHaveBeenCalled();
    expect(hrefs(document.body, "a")).toEqual([]);
  });
});
