// @vitest-environment happy-dom
// The Host's dashboard.
import { currentForm, progressFor, type OrganisationStatus } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HostDashboard from "@/app/host/page";
import { formsCopy } from "@/features/forms/copy";
import { hostCopy, organisationCopy } from "@/features/host/copy";
import { recordCopy } from "@/features/organisation/copy";
import { placementsCopy } from "@/features/placements/copy";
import { hrefs, panelOf, render, texts, tones } from "../site/render";
import { COMPLETE, held } from "./organisation";

const services = vi.hoisted(() => ({ own: vi.fn(), signature: vi.fn() }));
// An organisation that can have placements has none yet.
const placements = vi.hoisted(() => ({
  countOwn: async () => ({}),
  listOwn: async () => ({ items: [], page: 1, hasMore: false }),
}));
// No one has applied: the candidates have tests of their own.
const applications = vi.hoisted(() => ({
  read: { countCandidates: async () => ({}), candidateGroups: async () => [] },
}));
vi.mock("@/server/guard", async () => (await import("../host-guard")).hostGuard);
vi.mock("@/server/services", () => ({
  getServices: () => ({ organisations: services, placements, applications }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/host",
  notFound: () => {
    throw new Error("no such page");
  },
}));

const { total } = progressFor(currentForm("organisation_details"), {}, "signing");
const NAMED = { organisation_name: "Made-up Trust", country_or_region: "Elsewhere" };

const found = (status: OrganisationStatus, details: object = {}) =>
  services.own.mockResolvedValue({ outcome: "found", organisation: held(status, details) });
const none = () => services.own.mockResolvedValue({ outcome: "none" });
const shown = async () => render(await HostDashboard());
// Where the page itself leads, apart from the links beside it.
const ways = (page: ParentNode) =>
  [...page.querySelectorAll("a")]
    .filter((link) => !link.closest("nav"))
    .map((link) => link.getAttribute("href"));
const stages = (page: ParentNode) => [...page.querySelectorAll("ol > li")];

beforeEach(() => vi.resetAllMocks());

describe("the Host dashboard", () => {
  it("says there is nothing yet, and leads to starting", async () => {
    none();
    const page = await shown();
    expect(texts(page, "h1")).toEqual([hostCopy.heading]);
    expect(texts(page, "header p")).toContain(`${hostCopy.statusLabel}: ${hostCopy.notStarted}`);
    expect(page.textContent).toContain(`${hostCopy.unnamed} · ${hostCopy.toDo}`);
    expect(page.textContent).toContain(hostCopy.profile.none);
    expect(texts(page, "h2")).toEqual([
      hostCopy.actions.none.title,
      hostCopy.profile.title,
      hostCopy.placements.title,
      hostCopy.journey.title,
    ]);
    expect(ways(page)).toEqual(["/host/organisation"]);
    // Nothing saved, so nothing to review.
    expect(hrefs(page, "nav a")).toEqual(["/host", "/host/organisation"]);
    expect(page.querySelector("dl, progress")).toBeNull();
    expect(services.signature).not.toHaveBeenCalled();
  });

  it.each([
    ["draft", "/host/organisation", "neutral"],
    ["ready_to_sign", "/host/organisation/review", "attention"],
    ["active", undefined, "positive"],
  ] as const)("leads on, for an organisation that is %s, to its next step", async (...given) => {
    const [status, to, tone] = given;
    found(status, { ...COMPLETE, ...NAMED });
    const page = await shown();
    expect(texts(page, "header p")).toContain(
      `${hostCopy.statusLabel}: ${recordCopy.statuses[status]}`,
    );
    expect(tones(page)).toEqual([tone]);
    expect(texts(page, "h2")).toContain(
      status === "active" ? placementsCopy.nextAction.title : hostCopy.actions[status].title,
    );
    expect(page.textContent).toContain(
      `Made-up Trust · ${status === "active" ? hostCopy.ready : hostCopy.toDo}`,
    );
    // Once active, the next thing is done with a button, not a link.
    expect(ways(page)).toEqual(to ? [to, "/host/organisation"] : ["/host/organisation"]);
    // Complete details are edited, not completed.
    expect(texts(page, 'dl ~ a[href="/host/organisation"]')).toEqual([
      status === "draft" ? hostCopy.actions.draft.link : organisationCopy.review.edit,
    ]);
    expect(hrefs(page, "nav a")).toEqual([
      "/host",
      "/host/organisation",
      "/host/organisation/review",
      ...(status === "active" ? ["/host/placements", "/host/applications"] : []),
    ]);
    expect(texts(page, "dd")).toEqual(["Made-up Trust", "Elsewhere"]);
  });

  it("shows a dash for what is not answered yet", async () => {
    found("draft");
    expect(texts(await shown(), "dd")).toEqual(["—", "—"]);
  });

  it.each([
    ["nothing is answered", {}, 0],
    ["everything signing needs is", COMPLETE, total],
  ])("says how far the details are, when %s", async (_, details, done) => {
    found("draft", details);
    const page = await shown();
    const bar = page.querySelector("progress")!;
    expect([bar.value, bar.max]).toEqual([done, total]);
    expect(page.querySelector(`label[for="${bar.id}"]`)?.textContent).toBe(
      formsCopy.progress(done, total),
    );
  });

  it.each([
    ["none", 1],
    ["ready_to_sign", 1],
    ["active", 2],
  ] as const)("marks where a Host who is %s stands in the journey", async (status, now) => {
    if (status === "none") none();
    else found(status, COMPLETE);
    const all = stages(await shown());
    expect(all).toHaveLength(hostCopy.journey.stages.length);
    expect(all.map((one) => one.getAttribute("aria-current"))).toEqual(
      all.map((_, at) => (at === now ? "step" : null)),
    );
    expect(all.map((one) => one.textContent?.includes(hostCopy.journey.done))).toEqual(
      all.map((_, at) => at < now),
    );
  });

  it("asks an active Host for what the form has come to require, and nobody else", async () => {
    found("active", {});
    const asked = await shown();
    const note = asked.querySelector("[role=note]")!;
    expect(texts(note, "h2")).toEqual([hostCopy.newlyRequired.title]);
    expect(hrefs(note, "a")).toEqual(["/host/organisation"]);
    for (const [status, details] of [
      ["active", COMPLETE],
      ["draft", {}],
    ] as const) {
      found(status, details);
      expect((await shown()).querySelector("[role=note]")).toBeNull();
    }
  });

  it("shows what was signed, by whom and when, only once there is a signature", async () => {
    found("ready_to_sign", COMPLETE);
    expect(texts(await shown(), "h2")).not.toContain(recordCopy.agreement.title);
    found("active", COMPLETE);
    services.signature.mockResolvedValue({
      conditionsLabel: "2030 v1",
      signatoryName: "A. Person",
      signedAt: new Date("2030-01-02T10:00:00Z"),
    });
    const page = await shown();
    expect(texts(panelOf(page, recordCopy.agreement.title)!, "dd")).toEqual([
      "2030 v1",
      "A. Person",
      "2 Jan 2030",
    ]);
  });

  it("is no page to someone who may not have an organisation", async () => {
    services.own.mockResolvedValue({ outcome: "denied" });
    await expect(HostDashboard()).rejects.toThrow("no such page");
  });
});
