// @vitest-environment happy-dom
// Admin's applications: the list and its filters, and one application.
import { currentForm, SENT_STATUSES } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ApplicationPage, {
  generateMetadata as detailMetadata,
} from "@/app/admin/applications/[id]/page";
import ApplicationsPage, { generateMetadata } from "@/app/admin/applications/page";
import { adminApplicationsCopy as copy } from "@/features/admin-applications/copy";
import { applicationsCopy } from "@/features/applications/copy";
import { directoryCopy } from "@/features/directory/copy";
import { hrefs, panelOf, render, texts, tones } from "../site/render";
import { HOST_ID, listed, reviewed } from "./listed";

const services = vi.hoisted(() => ({
  applications: { read: { overview: vi.fn(), forReview: vi.fn() } },
  directory: { organisations: { named: vi.fn() } },
  forms: { form: vi.fn() },
}));
const isAdmin = vi.hoisted(() => vi.fn());
vi.mock("@/server/guard", async () => ({
  ...(await import("../admin-guard")).adminGuard,
  hasRole: isAdmin,
}));
vi.mock("@/server/services", () => ({ getServices: () => services }));
vi.mock("@/app/admin/applications/actions", () => ({ addSupportNote: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/applications",
  notFound: () => {
    throw new Error("no such page");
  },
}));

const { overview, forReview } = services.applications.read;
const { named } = services.directory.organisations;
const { columns, filter, status, notes, contact, activity } = copy;

const held = (items: ReturnType<typeof listed>[], more = {}) =>
  overview.mockResolvedValue({
    page: { items, page: 1, hasMore: false, ...more },
    placements: [
      listed({}, { id: "p1", number: 7, organisationId: HOST_ID }).placement,
      listed({}, { id: "p2", number: 8, organisationId: "o2", answers: {} }).placement,
    ],
  });
const list = async (query: Record<string, string> = {}) =>
  render(await ApplicationsPage({ searchParams: Promise.resolve(query) } as never));
const detail = async () =>
  render(await ApplicationPage({ params: Promise.resolve({ id: "a1" }) } as never));
const options = (page: ParentNode, name: string) =>
  [...page.querySelector<HTMLSelectElement>(`select[name=${name}]`)!.options].map(
    ({ value, textContent }) => [value, textContent],
  );

beforeEach(() => {
  vi.resetAllMocks();
  isAdmin.mockResolvedValue(true);
  held([]);
  named.mockResolvedValue([{ id: HOST_ID, details: { organisation_name: "Made-up Trust" } }]);
  services.forms.form.mockResolvedValue(currentForm("application"));
});

describe("the list of applications", () => {
  it("lists each with who, to whom, when and where it stands, and its way in", async () => {
    held([
      listed({ id: "a1" }, { organisationId: HOST_ID }),
      listed({ id: "a2", number: 6, answers: {}, status: "selected" }, { organisationId: "o2" }),
    ]);
    const page = await list();
    expect(texts(page, "h1")).toEqual([copy.title]);
    expect(page.textContent).toContain(copy.intro);
    expect(texts(page, "thead th")).toEqual(Object.values(columns));
    expect(texts(page, "tbody tr:first-child th, tbody tr:first-child td")).toEqual([
      "APP-005 · Made-up placement",
      "Made-up Person",
      "Made-up Trust",
      "2 Jan 2030",
      `${status.label}: ${status.statuses.submitted}`,
    ]);
    expect(texts(page, "tbody tr:nth-child(2) td").slice(0, 2)).toEqual([
      applicationsCopy.unnamed,
      directoryCopy.organisations.unnamed,
    ]);
    expect(hrefs(page, "tbody a")).toEqual(["/admin/applications/a1", "/admin/applications/a2"]);
    expect(tones(page)).toEqual(["progress", "attention"]);
  });

  it("offers each sent status, and each Host and placement applied to", async () => {
    const page = await list();
    expect(options(page, "status")).toEqual([
      ["", filter.anyStatus],
      ...SENT_STATUSES.map((key) => [key, status.statuses[key]]),
    ]);
    // By name, whatever order their placements are in.
    expect(options(page, "host")).toEqual([
      ["", filter.anyHost],
      ["o2", directoryCopy.organisations.unnamed],
      [HOST_ID, "Made-up Trust"],
    ]);
    expect(options(page, "placement").map(([value]) => value)).toEqual(["", "p1", "p2"]);
    const form = page.querySelector("form")!;
    expect(form.getAttribute("method")).toBe("get");
    expect(form.getAttribute("action")).toBe("/admin/applications");
    expect(page.textContent).not.toContain(filter.clear);
  });

  it("asks what the address says, shows it in the form and keeps it between pages", async () => {
    held([listed()], { page: 2, hasMore: true });
    const query = { status: "selected", host: HOST_ID, from: "2030-01-01", to: "2030-01-31" };
    const page = await list({ ...query, page: "2" });
    expect(overview).toHaveBeenCalledWith(expect.anything(), 2, {
      status: "selected",
      organisationId: HOST_ID,
      from: "2030-01-01",
      to: "2030-01-31",
    });
    const value = (name: string) => page.querySelector<HTMLInputElement>(`[name=${name}]`)!.value;
    expect(Object.keys(query).map(value)).toEqual(Object.values(query));
    const at = `/admin/applications?${new URLSearchParams(query)}`;
    const around = [...page.querySelectorAll("nav")].find(
      (nav) => nav.getAttribute("aria-label") === copy.pager.label,
    )!;
    expect(hrefs(around, "a")).toEqual([at, `${at}&page=3`]);
    expect(hrefs(page, "form a")).toEqual(["/admin/applications"]);
  });

  it("says there are none, or none that match", async () => {
    expect((await list()).textContent).toContain(copy.none);
    const narrowed = await list({ status: "paid" });
    expect(narrowed.textContent).toContain(copy.noMatch);
    expect(narrowed.textContent).not.toContain(copy.none);
  });

  it("is titled for an Admin alone", async () => {
    await expect(generateMetadata()).resolves.toEqual({ title: copy.title });
    await expect(detailMetadata()).resolves.toEqual({ title: copy.eyebrow });
    isAdmin.mockResolvedValue(false);
    await expect(generateMetadata()).resolves.toEqual({});
    await expect(detailMetadata()).resolves.toEqual({});
  });
});

describe("one application", () => {
  it("is no page for a draft, or an ID that names none", async () => {
    forReview.mockResolvedValue(undefined);
    await expect(detail()).rejects.toThrow("no such page");
  });

  it("shows who applied to what, what they wrote and how to reach them", async () => {
    forReview.mockResolvedValue(reviewed({ question: "Why here?" }));
    const page = await detail();
    expect(forReview).toHaveBeenCalledWith(expect.anything(), "a1");
    expect(texts(page, "h1")).toEqual(["Made-up Person"]);
    expect(page.textContent).toContain("APP-005 · PLC-007 · Made-up placement · Made-up Trust");
    expect(page.textContent).toContain(copy.noApproval);
    expect(page.textContent).toContain(copy.sections.application);
    expect(page.textContent).toContain("Made-up years.");
    expect(panelOf(page, contact.title)).toBeUndefined();
    expect(hrefs(page, 'a[href^="mailto:"]')).toEqual(["mailto:volunteer@example.test"]);
    expect(page.textContent).toContain(activity.sent);
    expect(hrefs(page, "a")).toContain("/admin/placements/p1");
    expect(hrefs(page, "a")).toContain(`/admin/organisations/${HOST_ID}`);
    expect(page.textContent).not.toContain(copy.decided);
  });

  it("shows the Host's message once there is one, and no contact where none is held", async () => {
    const given = reviewed({ contact: undefined });
    forReview.mockResolvedValue({
      ...given,
      application: { ...given.application, status: "selected", decisionMessage: "Welcome." },
    });
    const page = await detail();
    expect(page.textContent).toContain(copy.decided);
    expect(page.textContent).toContain("Welcome.");
    expect(page.textContent).not.toContain(contact.title);
  });

  it("sets the notes apart as Admin's own, each signed", async () => {
    forReview.mockResolvedValue(
      reviewed({
        notes: [
          {
            id: "n2",
            applicationId: "a1",
            adminUserId: "a1",
            body: "Second.",
            by: "Made-up Admin",
            createdAt: new Date("2030-01-04T09:00:00Z"),
          },
          {
            id: "n1",
            applicationId: "a1",
            adminUserId: "gone",
            body: "First.",
            createdAt: new Date("2030-01-03T09:00:00Z"),
          },
        ],
      }),
    );
    const section = panelOf(await detail(), notes.title);
    const page = section ?? document.body;
    expect(page.textContent).toContain(notes.only);
    expect(texts(page, "li p")).toEqual([
      "Second.",
      "Made-up Admin · 4 Jan 2030",
      "First.",
      `${notes.unsigned} · 3 Jan 2030`,
    ]);
    expect(page.textContent).not.toContain(notes.none);
  });

  it("says there are no notes yet", async () => {
    forReview.mockResolvedValue(reviewed());
    expect((await detail()).textContent).toContain(notes.none);
  });
});
