// @vitest-environment happy-dom
// Where a placement stands, as its Host is told.
import { PLACEMENT_STATUSES, type PlacementStatus } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { services } from "./page-mocks";
import PlacementStatusPage from "@/app/host/placements/[id]/page";
import { placementsCopy } from "@/features/placements/copy";
import { buttonWith, hrefs, render, texts, tones } from "../site/render";
import { placed, sentIn } from "./placement";

const { progress: words, editor, actions } = placementsCopy;
const found = (status: PlacementStatus, submissions = [sentIn()], changes = {}) =>
  services.placements.own.mockResolvedValue({ placement: placed(status, changes), submissions });
const shown = async () =>
  render(await PlacementStatusPage({ params: Promise.resolve({ id: "p1" }) } as never));
// Each stage, as sight and a screen reader tell it.
const stages = (page: ParentNode) =>
  [...page.querySelectorAll(`[aria-label="${words.stages}"] li`)].map((stage) => ({
    now: stage.getAttribute("aria-current") === "step",
    done: stage.textContent?.includes(words.done),
  }));

beforeEach(() => vi.resetAllMocks());

describe("a placement's progress", () => {
  it("heads it with the wireframe's words, then says what it is and where it stands", async () => {
    found("submitted");
    const page = await shown();
    expect(texts(page, "h1")).toEqual([words.title]);
    expect(page.textContent).toContain(words.intro);
    expect(texts(page, "h2")[0]).toBe("PLC-007 · Made-up placement");
    expect(tones(page)).toEqual(["progress"]);
    expect(page.textContent).toContain(words.nextStep.submitted);
  });

  it.each([
    ["draft", [true, false, false, false]],
    ["changes_requested", [true, false, false, false]],
    ["submitted", [false, true, false, false]],
    ["under_review", [false, false, true, false]],
  ] as const)(
    "shows a %s placement at its stage, with those before it done",
    async (status, now) => {
      found(status);
      const page = await shown();
      expect(stages(page).map(({ now: here }) => here)).toEqual(now);
      expect(stages(page).map(({ done }) => done)).toEqual(
        now.map((_, at) => at < now.indexOf(true)),
      );
      expect(texts(page, `[aria-label="${words.stages}"] li > span:last-child`)).toEqual(
        words.steps.map((step, at) => (at < now.indexOf(true) ? `${step} ${words.done}` : step)),
      );
    },
  );

  it("shows a published placement as through every stage", async () => {
    found("published");
    expect(stages(await shown()).map(({ done }) => done)).toEqual([true, true, true, true]);
  });

  it("shows an archived placement at none, saying it is no longer published", async () => {
    found("archived");
    const page = await shown();
    expect(page.querySelector(`[aria-label="${words.stages}"]`)).toBeNull();
    expect(page.textContent).toContain(words.nextStep.archived);
  });

  it.each(PLACEMENT_STATUSES)("says what happens next for a %s placement", async (status) => {
    found(status);
    expect(await shown()).toHaveProperty(
      "textContent",
      expect.stringContaining(words.nextStep[status]),
    );
  });

  it.each([
    ["draft", actions.continue, "edit"],
    ["changes_requested", actions.revise, "edit"],
    ["submitted", actions.viewSubmitted, "preview"],
    ["published", actions.view, "preview"],
  ] as const)("leads a %s placement on by %s", async (status, label, way) => {
    found(status);
    const page = await shown();
    const main = [...page.querySelectorAll("main a, a")].find((link) =>
      link.textContent?.includes(label),
    );
    expect(main?.getAttribute("href")).toBe(`/host/placements/p1/${way}`);
  });

  it("offers a preview only while the placement can still be changed", async () => {
    found("draft");
    expect(hrefs(await shown(), "a")).toContain("/host/placements/p1/preview");
    document.body.replaceChildren();
    found("submitted");
    const page = await shown();
    expect(texts(page, "a")).not.toContain(editor.preview);
  });

  it("leads a published placement to its public page, and no other to one", async () => {
    found("published", [sentIn()], { slug: "records-7", publishedSubmissionId: "s1" });
    const link = [...(await shown()).querySelectorAll("a")].find(
      ({ textContent }) => textContent === words.publicPage,
    );
    expect(link?.getAttribute("href")).toBe("/placements/records-7");
    // Never published, or taken down: nothing live to lead to.
    for (const [status, changes] of [
      ["submitted", {}],
      ["archived", { publishedSubmissionId: "s1" }],
    ] as const) {
      found(status, [sentIn()], { slug: "records-7", ...changes });
      expect((await shown()).textContent).not.toContain(words.publicPage);
    }
    // Published with no address: nothing to lead to.
    found("published");
    expect((await shown()).textContent).not.toContain(words.publicPage);
  });

  it("still leads to the public page while the Host changes what is published", async () => {
    for (const status of ["draft", "submitted", "changes_requested"] as const) {
      document.body.replaceChildren();
      found(status, [sentIn()], { slug: "records-7", publishedSubmissionId: "s1" });
      expect(hrefs(await shown(), "a")).toContain("/placements/records-7");
    }
  });

  it("offers to take a published placement up again, as it was shown, and no other", async () => {
    found("published", [sentIn()], { slug: "records-7", publishedSubmissionId: "s1" });
    const page = await shown();
    expect(buttonWith(page, actions.startRevision)).toBeDefined();
    expect(page.querySelector<HTMLInputElement>('input[name="tk.record_version"]')?.value).toBe(
      "4",
    );
    for (const status of PLACEMENT_STATUSES.filter((each) => each !== "published")) {
      document.body.replaceChildren();
      found(status);
      expect(buttonWith(await shown(), actions.startRevision)).toBeUndefined();
    }
  });

  it("sets TravelKind's message apart, once there is one", async () => {
    found("changes_requested", [
      sentIn({ decision: "changes_requested", messageToHost: "Say more.\nAnd why." }),
    ]);
    const note = (await shown()).querySelector("[role=note]")!;
    expect(texts(note, "h2")).toEqual([words.message]);
    expect(note.querySelector("p")?.textContent).toBe("Say more.\nAnd why.");
  });

  it("shows no message where none was written", async () => {
    found("submitted");
    expect((await shown()).querySelector("[role=note]")).toBeNull();
  });

  it("lists what happened, the newest first, with the time", async () => {
    found(
      "changes_requested",
      [
        sentIn({
          id: "s2",
          submittedAt: new Date("2030-02-01T09:00:00Z"),
          decision: "changes_requested",
          decidedAt: new Date("2030-02-03T09:00:00Z"),
        }),
        sentIn({
          id: "s1",
          submittedAt: new Date("2030-01-01T09:00:00Z"),
          decision: "changes_requested",
          decidedAt: new Date("2030-01-02T09:00:00Z"),
        }),
      ],
      { updatedAt: new Date("2030-02-10T09:00:00Z") },
    );
    const page = await shown();
    const { events } = words;
    expect(texts(page, "ol li p")).toEqual([
      events.saved,
      events.changes_requested,
      events.submitted,
      events.changes_requested,
      events.submitted,
    ]);
    expect(page.querySelector("time")?.getAttribute("datetime")).toBe("2030-02-10T09:00:00.000Z");
    expect(texts(page, "time")[0]).toBe("10 Feb 2030, 09:00");
  });

  it("says nothing of a save that came before the changes were asked for", async () => {
    // Last saved on 2 Jan 2030, and the decision came after.
    found("changes_requested", [
      sentIn({ decision: "changes_requested", decidedAt: new Date("2030-01-05T09:00:00Z") }),
    ]);
    expect(texts(await shown(), "ol li p")).toEqual([
      words.events.changes_requested,
      words.events.submitted,
    ]);
  });

  it("says a draft was saved when nothing was ever sent", async () => {
    found("draft", []);
    expect(texts(await shown(), "ol li p")).toEqual([words.events.saved]);
  });

  it("says nothing of a save for a placement that can no longer be changed", async () => {
    found("submitted", [sentIn()], { updatedAt: new Date("2031-01-01T00:00:00Z") });
    expect(texts(await shown(), "ol li p")).toEqual([words.events.submitted]);
  });

  it("is no page for a placement that is not the Host's", async () => {
    services.placements.own.mockResolvedValue(undefined);
    await expect(shown()).rejects.toThrow("no such page");
  });
});
