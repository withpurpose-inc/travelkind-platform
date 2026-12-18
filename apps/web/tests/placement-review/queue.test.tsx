// @vitest-environment happy-dom
// Admin's queue of submitted placements.
import { PLACEMENT_STATUSES, QUEUED_STATUSES } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { services } from "./mocks";
import PlacementQueue from "@/app/admin/placements/page";
import { directoryCopy } from "@/features/directory/copy";
import { reviewCopy } from "@/features/placement-review/copy";
import { placementsCopy } from "@/features/placements/copy";
import { hrefs, render, texts, tones } from "../site/render";
import { placed } from "../placements/placement";

const { queue, filter } = reviewCopy;
const { queue: asked, named } = {
  queue: services.placements.queue,
  named: services.directory.organisations.named,
};
const found = (items: unknown[], more = {}) =>
  asked.mockResolvedValue({ items, page: 1, hasMore: false, ...more });
const shown = async (query: Record<string, string> = {}) =>
  render(await PlacementQueue({ searchParams: Promise.resolve(query) } as never));

beforeEach(() => {
  vi.resetAllMocks();
  found([]);
  named.mockResolvedValue([]);
});

describe("the queue of placements", () => {
  it("is headed with the wireframe's words and lists each with its host, change and status", async () => {
    found([
      placed("submitted", { id: "p1", number: 1, organisationId: "o1" }),
      placed("changes_requested", { id: "p2", number: 2, organisationId: "o2", answers: {} }),
    ]);
    named.mockResolvedValue([{ id: "o1", details: { organisation_name: "Made-up Trust" } }]);
    const page = await shown();
    expect(texts(page, "h1")).toEqual([queue.title]);
    expect(page.textContent).toContain(queue.intro);
    expect(texts(page, "tbody tr:first-child td, tbody tr:first-child th")).toEqual([
      "PLC-001 · Made-up placement",
      "Made-up Trust",
      "2 Jan 2030",
      `${placementsCopy.status}: ${placementsCopy.statuses.submitted}`,
    ]);
    // A host with no name yet, and a placement with no title, are told by what they are.
    expect(texts(page, "tbody tr:nth-child(2) td, tbody tr:nth-child(2) th").slice(0, 2)).toEqual([
      `PLC-002 · ${placementsCopy.untitled}`,
      directoryCopy.organisations.unnamed,
    ]);
    expect(tones(page)).toEqual(["progress", "attention"]);
    expect(hrefs(page, "tbody a")).toEqual(["/admin/placements/p1", "/admin/placements/p2"]);
  });

  it("marks a live placement its Host is changing, and no other, beside its status", async () => {
    found([
      placed("draft", { id: "p1", number: 1, publishedSubmissionId: "s1" }),
      placed("submitted", { id: "p2", number: 2, publishedSubmissionId: "s1" }),
      placed("published", { id: "p3", number: 3, publishedSubmissionId: "s1" }),
      placed("archived", { id: "p4", number: 4, publishedSubmissionId: "s1" }),
      placed("submitted", { id: "p5", number: 5 }),
    ]);
    const page = await shown();
    const rows = [...page.querySelectorAll("tbody tr")].map((row) => row.textContent ?? "");
    expect(rows.map((row) => row.includes(queue.live))).toEqual([true, true, false, false, false]);
    expect(rows[0]).toContain(placementsCopy.statuses.draft);
  });

  it("asks the hosts' names of the organisations the page holds, and for the page the address names", async () => {
    found([placed("submitted", { organisationId: "o9" })]);
    await shown({ page: "3" });
    expect(asked).toHaveBeenCalledWith(expect.anything(), 3, undefined);
    expect(named).toHaveBeenCalledWith(expect.anything(), ["o9"]);
  });

  it("says there is nothing to review where there is nothing", async () => {
    expect((await shown()).textContent).toContain(queue.none);
  });

  it("offers every status the queue holds, but a draft, with the one asked for chosen", async () => {
    const page = await shown({ status: "under_review" });
    const select = page.querySelector("select")!;
    expect([...select.options].map(({ value }) => value)).toEqual(["", ...QUEUED_STATUSES]);
    expect(PLACEMENT_STATUSES).toContain("draft");
    expect(select.options[0].textContent).toBe(filter.all);
    expect(select.value).toBe("under_review");
    expect(asked).toHaveBeenCalledWith(expect.anything(), 1, "under_review");
    // A form that asks by address: it works without scripts.
    const form = page.querySelector("form")!;
    expect(form.getAttribute("method")).toBe("get");
    expect(form.getAttribute("action")).toBe("/admin/placements");
  });

  it.each(["draft", "published,archived", "nonsense", ""])(
    "ignores %j as a status",
    async (status) => {
      const page = await shown({ status });
      expect(asked).toHaveBeenCalledWith(expect.anything(), 1, undefined);
      expect(page.querySelector("select")?.value).toBe("");
    },
  );

  it("keeps the status in the address between pages", async () => {
    found([placed("submitted")], { page: 2, hasMore: true });
    const page = await shown({ status: "submitted", page: "2" });
    expect(hrefs(page, `nav[aria-label="${queue.pager.label}"] a`)).toEqual([
      "/admin/placements?status=submitted",
      "/admin/placements?status=submitted&page=3",
    ]);
  });

  it("leaves the address plain between pages when no status is chosen", async () => {
    found([placed("submitted")], { page: 2, hasMore: true });
    const page = await shown({ page: "2" });
    expect(hrefs(page, `nav[aria-label="${queue.pager.label}"] a`)).toEqual([
      "/admin/placements",
      "/admin/placements?page=3",
    ]);
  });
});
