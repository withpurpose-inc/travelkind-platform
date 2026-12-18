// @vitest-environment happy-dom
// A Host's candidates: the list by placement, one application, and what the
// dashboard says of them.
import { currentForm } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CandidatePage from "@/app/host/applications/[id]/page";
import CandidatesPage from "@/app/host/applications/page";
import HostDashboard from "@/app/host/page";
import { applicationsCopy } from "@/features/applications/copy";
import { candidatesCopy } from "@/features/candidates/copy";
import { hrefs, panelOf, render, texts, tones } from "../site/render";
import { held } from "../host/organisation";
import { placed } from "../placements/placement";
import { applied, candidateOf, group } from "./candidates";

const services = vi.hoisted(() => ({
  organisations: { own: vi.fn(), signature: vi.fn() },
  placements: {
    countOwn: async () => ({ published: 2 }),
    listOwn: async () => ({ items: [], page: 1, hasMore: false }),
  },
  applications: {
    read: {
      candidate: vi.fn(),
      candidateGroups: vi.fn(),
      listCandidates: vi.fn(),
      countCandidates: vi.fn(),
    },
  },
  forms: { form: vi.fn() },
}));
vi.mock("@/server/guard", async () => (await import("../host-guard")).hostGuard);
vi.mock("@/server/services", () => ({ getServices: () => services }));
vi.mock("@/app/host/applications/actions", () => ({ decideOnCandidate: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/host/applications",
  notFound: () => {
    throw new Error("no such page");
  },
}));

const { own } = services.organisations;
const { candidate, candidateGroups, listCandidates, countCandidates } = services.applications.read;
const { status: statusWords, activity } = candidatesCopy;

const list = async (query: Record<string, string> = {}) =>
  render(await CandidatesPage({ searchParams: Promise.resolve(query) } as never));
const detail = async () =>
  render(await CandidatePage({ params: Promise.resolve({ id: "a1" }) } as never));

beforeEach(() => {
  vi.resetAllMocks();
  own.mockResolvedValue({ outcome: "found", organisation: held("active") });
  countCandidates.mockResolvedValue({ submitted: 2 });
  candidateGroups.mockResolvedValue([]);
  services.forms.form.mockResolvedValue(currentForm("application"));
});

describe("the list of candidates", () => {
  const second = placed("published", { id: "p2", number: 8, answers: { title: "Another" } });
  const two = () =>
    candidateGroups.mockResolvedValue([
      group([applied(), applied("selected", { id: "a2", number: 6, answers: {} })], {
        counts: { submitted: 2, selected: 1, withdrawn: 4 },
      }),
      group([applied("not_selected", { id: "a3" })], {
        placement: second,
        counts: { not_selected: 1 },
      }),
    ]);

  it("says there are none, and counts none in the links beside it", async () => {
    countCandidates.mockResolvedValue({});
    const page = await list();
    expect(page.textContent).toContain(candidatesCopy.none);
    expect(page.querySelector('nav a[href="/host/applications"]')?.textContent).toBe(
      candidatesCopy.link,
    );
    expect(panelOf(page, candidatesCopy.byPlacement)).toBeUndefined();
  });

  it("groups them by placement, with who waits and each one's way in", async () => {
    two();
    const page = await list();
    expect(candidateGroups).toHaveBeenCalledWith(expect.anything(), 5);
    expect(texts(page, "h2")).toEqual([
      candidatesCopy.byPlacement,
      "PLC-007 · Made-up placement",
      "PLC-008 · Another",
    ]);
    // Only the first placement has anyone waiting.
    expect(page.textContent).toContain(candidatesCopy.awaiting(2, 1));
    expect(page.textContent).toContain(candidatesCopy.tally(2, 7));
    expect(page.textContent).toContain(candidatesCopy.tally(0, 1));
    expect(texts(page, "li > div > p:first-child")).toEqual([
      "Made-up Person",
      applicationsCopy.unnamed,
      "Made-up Person",
    ]);
    expect(texts(page, "section li a")).toEqual([
      `${candidatesCopy.review}: Made-up Person→`,
      `${candidatesCopy.view}: ${applicationsCopy.unnamed}→`,
      `${candidatesCopy.view}: Made-up Person→`,
    ]);
    expect(hrefs(page, "section li a")).toEqual([
      "/host/applications/a1",
      "/host/applications/a2",
      "/host/applications/a3",
    ]);
    expect(tones(page)).toEqual(["progress", "attention", "neutral"]);
    expect(page.textContent).toContain("APP-005");
    expect(page.textContent).toContain(statusWords.statuses.submitted);
  });

  it("offers all of a placement's only where more are held than are shown", async () => {
    two();
    const page = await list();
    expect(hrefs(page, "section > a")).toEqual(["/host/applications?placement=p1"]);
    expect(texts(page, "section > a")).toEqual([candidatesCopy.allOf(7)]);
  });

  it("shows one placement's by the page asked, and leads between them", async () => {
    two();
    listCandidates.mockResolvedValue({ items: [applied()], page: 2, hasMore: true });
    const page = await list({ placement: "p1", page: "2" });
    expect(listCandidates).toHaveBeenCalledWith(expect.anything(), 2, { placementId: "p1" });
    expect(texts(page, "h2")).toEqual(["PLC-007 · Made-up placement"]);
    expect(hrefs(page, "section li a")).toEqual(["/host/applications/a1"]);
    const around = [...page.querySelectorAll("nav")].find(
      (nav) => nav.getAttribute("aria-label") === candidatesCopy.pager.label,
    )!;
    expect(hrefs(around, "a")).toEqual([
      "/host/applications?placement=p1",
      "/host/applications?placement=p1&page=3",
    ]);
    expect(hrefs(page, 'a[href="/host/applications"]').length).toBeGreaterThan(1);
  });

  it("is no page for a placement with no applications to this Host", async () => {
    two();
    await expect(list({ placement: "other" })).rejects.toThrow("no such page");
    expect(listCandidates).not.toHaveBeenCalled();
  });
});

describe("one candidate", () => {
  const shown = async (...given: Parameters<typeof candidateOf>) => {
    candidate.mockResolvedValue(candidateOf(...given));
    return detail();
  };
  const decisionButtons = (page: ParentNode) => texts(page, "button");

  it("is no page where core finds none", async () => {
    candidate.mockResolvedValue(undefined);
    await expect(detail()).rejects.toThrow("no such page");
    expect(candidate).toHaveBeenCalledWith(expect.anything(), "a1");
  });

  it("shows who, what for, what they wrote and the Host's own question", async () => {
    const page = await shown(
      "submitted",
      { question: "Made-up question?" },
      { answers: { name: "Made-up Person", placement_answer: "Made-up reply." } },
    );
    expect(texts(page, "h1")).toEqual(["Made-up Person"]);
    expect(texts(page, "h2")).toContain(candidatesCopy.sections.application);
    // Read after the answers and the decision, where the screen is narrow.
    expect(texts(page, "aside h2")).toContain(activity.title);
    expect(page.textContent).toContain("PLC-007 · Made-up placement");
    expect(page.textContent).toContain("APP-005");
    expect(page.textContent).toContain("Made-up question?");
    expect(page.textContent).toContain("Made-up reply.");
    expect(hrefs(page, "a")).toContain("/host/applications");
  });

  it("asks no question of its own where the placement asks none", async () => {
    const page = await shown("submitted", {}, { answers: { placement_answer: "Unasked." } });
    expect(page.textContent).not.toContain("Unasked.");
  });

  it("offers the decision while this Host may make it, and no contact", async () => {
    const page = await shown("submitted");
    expect(decisionButtons(page)).toEqual([
      candidatesCopy.decision.select,
      candidatesCopy.decision.notSelect,
    ]);
    expect(page.querySelector<HTMLInputElement>('[name="tk.record_version"]')?.value).toBe("3");
    expect(page.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(page.textContent).not.toContain(candidatesCopy.inactive);
  });

  it("says why there is no decision to make for one who waits", async () => {
    const page = await shown("submitted", { mayDecide: false });
    expect(decisionButtons(page)).toEqual([]);
    expect(page.textContent).toContain(candidatesCopy.inactive);
  });

  it("shows the message sent and, once shared, how to reach them", async () => {
    const page = await shown(
      "selected",
      { contact: { email: "person@example.test" } },
      { decisionMessage: "Made-up welcome.", hostDecidedAt: new Date("2030-01-03T09:00:00Z") },
    );
    expect(decisionButtons(page)).toEqual([]);
    expect(page.textContent).not.toContain(candidatesCopy.inactive);
    expect(page.textContent).toContain("Made-up welcome.");
    expect(hrefs(page, 'a[href^="mailto:"]')).toEqual(["mailto:person@example.test"]);
    expect(texts(panelOf(page, activity.title)!, "li p:first-child")).toEqual([
      activity.selected,
      activity.sent,
    ]);
  });

  it.each([
    ["not_selected", [activity.notSelected, activity.sent]],
    ["declined", [activity.declined, activity.selected, activity.sent]],
    ["withdrawn", [activity.withdrawn, activity.selected, activity.sent]],
    ["committed", [activity.committed, activity.selected, activity.sent]],
  ] as const)("tells what happened, newest first: %s", async (status, titles) => {
    const later = status === "not_selected" ? undefined : new Date("2030-01-04T09:00:00Z");
    const page = await shown(
      status,
      {},
      { hostDecidedAt: new Date("2030-01-03T09:00:00Z"), volunteerDecidedAt: later },
    );
    expect(texts(panelOf(page, activity.title)!, "li p:first-child")).toEqual(titles);
  });
});

describe("the candidates on the dashboard", () => {
  const dashboard = async () => render(await HostDashboard());

  it("says who waits, and lists each placement that has applications", async () => {
    candidateGroups.mockResolvedValue([
      group([], { counts: { submitted: 2, selected: 1 } }),
      group([], { placement: placed("published", { id: "p2" }), counts: { submitted: 1 } }),
    ]);
    const page = await dashboard();
    expect(candidateGroups).toHaveBeenCalledWith(expect.anything(), 0);
    expect(texts(page, "h2")).toContain(candidatesCopy.awaitingTitle(3));
    expect(page.textContent).toContain(candidatesCopy.across(2));
    expect(page.querySelector('nav a[href="/host/applications"]')?.textContent).toContain("3");
    expect(page.textContent).toContain(candidatesCopy.tally(2, 3));
    expect(hrefs(page, "main a, div a")).toContain("/host/applications?placement=p2");
    const stat = [...page.querySelectorAll('a[href="/host/applications"]')].map(
      (link) => link.textContent,
    );
    expect(stat).toContain(`3${candidatesCopy.stat}`);
    expect(stat).toContain(`${candidatesCopy.reviewEvery}→`);
  });

  it("asks nothing of the Host where nobody waits", async () => {
    candidateGroups.mockResolvedValue([group([], { counts: { selected: 1 } })]);
    const page = await dashboard();
    expect(texts(page, "h2")).not.toContain(candidatesCopy.awaitingTitle(0));
    expect(texts(page, "h2")).toContain(candidatesCopy.byPlacement);
  });

  it("says nothing of them for a Host who can have no placements", async () => {
    own.mockResolvedValue({ outcome: "found", organisation: held("draft") });
    const page = await dashboard();
    expect(candidateGroups).not.toHaveBeenCalled();
    expect(page.querySelector('a[href="/host/applications"]')).toBeNull();
    expect(texts(page, "h2")).not.toContain(candidatesCopy.byPlacement);
  });
});
