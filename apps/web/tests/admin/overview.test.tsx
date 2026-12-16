// @vitest-environment happy-dom
// Admin's overview, and the links of Admin's workspace.
import type { Organisation, Role } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminWorkspace } from "@/features/admin/admin-frame";
import { adminCopy } from "@/features/admin/copy";
import { ADMIN_LINKS, SETTINGS_LINKS } from "@/features/admin/links";
import { AdminOverview, NEWEST_SHOWN } from "@/features/admin/overview";
import { conditionsCopy } from "@/features/conditions/copy";
import { feesCopy } from "@/features/fees/copy";
import { directoryCopy } from "@/features/directory/copy";
import { reviewCopy } from "@/features/placement-review/copy";
import { recordCopy } from "@/features/organisation/copy";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { hrefs, render, texts, tones } from "../site/render";

const visitor = vi.hoisted(() => vi.fn());
const path = vi.hoisted(() => vi.fn());
vi.mock("@/server/visitor", () => ({ currentVisitor: visitor }));
vi.mock("next/navigation", () => ({ usePathname: path }));
const linkStatus = vi.hoisted(() => vi.fn());
vi.mock("next/link", async (actual) => ({
  ...(await actual<typeof import("next/link")>()),
  useLinkStatus: linkStatus,
}));

const countQueue = vi.hoisted(() => vi.fn());
vi.mock("@/server/services", () => ({ getServices: () => ({ placements: { countQueue } }) }));

const { statuses } = recordCopy;

const organisation = (id: string, changes: Partial<Organisation> = {}): Organisation => ({
  id,
  version: 1,
  status: "draft",
  details: { organisation_name: `Trust ${id}` },
  detailsFormVersion: 1,
  memberIds: [],
  ...changes,
});

const COUNTS = { active: 4, ready_to_sign: 2, draft: 7 };

const overview = (
  organisations: Organisation[] = [],
  counts = COUNTS,
  awaiting = 0,
  signable = true,
  feeSet = true,
) =>
  render(
    <AdminOverview
      counts={counts}
      organisations={organisations}
      awaiting={awaiting}
      signable={signable}
      feeSet={feeSet}
    />,
  );

const signedIn = (...roles: Role[]) =>
  visitor.mockResolvedValue({
    status: "signed-in",
    actor: { userId: "one", roles, emailVerified: true },
  });

beforeEach(() => {
  vi.resetAllMocks();
  path.mockReturnValue("/admin");
  linkStatus.mockReturnValue({ pending: false });
  countQueue.mockResolvedValue({});
});

describe("the overview", () => {
  it("leads with its question and the next thing to do", async () => {
    const page = await overview();
    expect(texts(page, "h1")).toEqual([adminCopy.title]);
    expect(texts(page, "h2")).toEqual([
      adminCopy.next.title,
      adminCopy.onboarding.title,
      adminCopy.settings,
    ]);
    expect(page.textContent).toContain(adminCopy.onboarding.note);
    expect(page.textContent).toContain(adminCopy.next.body);
    const next = [...page.querySelectorAll("a")].find(
      (link) => link.textContent === `${adminCopy.next.action}→`,
    );
    expect(next?.getAttribute("href")).toBe("/admin/organisations");
    expect(next?.querySelector("[aria-hidden=true]")?.textContent).toBe("→");
  });

  it("says nothing of the conditions while Hosts can sign them", async () => {
    const page = await overview();
    expect(page.textContent).not.toContain(conditionsCopy.admin.missing.title);
  });

  it("warns first, with the way to the conditions, while Hosts have none to sign", async () => {
    const page = await overview([], COUNTS, 0, false);
    const { title, body, action } = conditionsCopy.admin.missing;
    const banner = page.querySelector(`section[aria-label="${title}"]`);
    expect(banner?.textContent).toContain(body);
    expect(banner?.className).toContain("bg-status-attention");
    expect(hrefs(banner!, "a")).toEqual([routes.adminConditions]);
    expect(texts(banner!, "a")).toEqual([action]);
    // Before what is suggested next.
    expect(banner?.nextElementSibling?.textContent).toContain(adminCopy.next.title);
  });

  it("says nothing of the fee while one has taken effect", async () => {
    const page = await overview();
    expect(page.textContent).not.toContain(feesCopy.admin.missing.title);
  });

  it("warns, with the way to set it, while no fee has taken effect", async () => {
    const page = await overview([], COUNTS, 0, true, false);
    const { title, body, action } = feesCopy.admin.missing;
    const banner = page.querySelector(`section[aria-label="${title}"]`);
    expect(banner?.textContent).toContain(body);
    expect(banner?.className).toContain("bg-status-attention");
    expect(hrefs(banner!, "a")).toEqual([routes.adminFees]);
    expect(texts(banner!, "a")).toEqual([action]);
    expect(banner?.nextElementSibling?.textContent).toContain(adminCopy.next.title);
  });

  it("warns of both, the conditions first, when neither is in place", async () => {
    const page = await overview([], COUNTS, 0, false, false);
    const banners = [...page.querySelectorAll("section[aria-label]")].map((one) =>
      one.getAttribute("aria-label"),
    );
    expect(banners.slice(0, 2)).toEqual([
      conditionsCopy.admin.missing.title,
      feesCopy.admin.missing.title,
    ]);
  });

  it("counts the organisations in each status, each count leading to them", async () => {
    const page = await overview();
    const counts = `ul[aria-label="${adminCopy.counts.label}"]`;
    expect(texts(page, `${counts} strong`)).toEqual(["0", "4", "2", "7"]);
    expect(texts(page, `${counts} strong + span`)).toEqual([
      reviewCopy.stat,
      adminCopy.counts.active,
      statuses.ready_to_sign,
      statuses.draft,
    ]);
    expect(hrefs(page, `${counts} a`)).toEqual([
      "/admin/placements",
      ...Array(3).fill("/admin/organisations"),
    ]);
  });

  it.each([
    [1, "1 placement is"],
    [3, "3 placements are"],
  ])("makes reviewing the next thing to do while %i wait", async (waiting, said) => {
    const page = await overview([], COUNTS, waiting);
    expect(texts(page, "h2")[0]).toBe(reviewCopy.next.title);
    expect(page.textContent).toContain(said);
    expect(page.textContent).not.toContain(adminCopy.next.body);
    const next = [...page.querySelectorAll("a")].find(
      (link) => link.textContent === `${reviewCopy.next.action}→`,
    );
    expect(next?.getAttribute("href")).toBe("/admin/placements");
    expect(texts(page, "ul[aria-label] strong")[0]).toBe(String(waiting));
  });

  it("says there are no organisations where there are none", async () => {
    const page = await overview([]);
    expect(page.textContent).toContain(directoryCopy.organisations.none);
    expect(page.textContent).not.toContain(adminCopy.onboarding.all);
  });

  it("shows the newest, each with its country and status, and the way to the rest", async () => {
    const held = [
      organisation("a", { status: "active", details: { country_or_region: "Elsewhere" } }),
      ...["b", "c", "d", "e", "f"].map((id) => organisation(id)),
    ];
    const page = await overview(held);
    const rows = [...page.querySelectorAll("ul.divide-y > li")];
    expect(rows).toHaveLength(NEWEST_SHOWN);
    expect(rows[0].textContent).toContain(directoryCopy.organisations.unnamed);
    expect(rows[0].textContent).toContain("Elsewhere");
    expect(rows[0].textContent).toContain(statuses.active);
    expect(rows[1].textContent).toContain(`Trust b${statuses.draft}`);
    expect(page.textContent).not.toContain("Trust f");
    expect(hrefs(page, "ul.divide-y a").slice(0, 2)).toEqual([
      "/admin/organisations/a",
      "/admin/organisations/b",
    ]);
    const rest = [...page.querySelectorAll("a")].find(
      (link) => link.textContent === `${adminCopy.onboarding.all}→`,
    );
    expect(rest?.getAttribute("href")).toBe("/admin/organisations");
    expect(rest?.querySelector("[aria-hidden=true]")?.textContent).toBe("→");
  });

  it("colours each status after what it asks for", async () => {
    const page = await overview(
      (["draft", "ready_to_sign", "active"] as const).map((status) =>
        organisation(status, { status }),
      ),
    );
    expect(tones(page)).toEqual(["neutral", "attention", "positive"]);
  });

  it("leads to each of the settings by its name, with an arrow read out to nobody", async () => {
    const page = await overview();
    for (const { href, label } of SETTINGS_LINKS) {
      const link = page.querySelector(`a[href="${href}"]`);
      expect(link?.textContent).toBe(`${label}→`);
      expect(link?.querySelector("[aria-hidden=true]")?.textContent).toBe("→");
    }
  });
});

describe("the links of Admin's workspace", () => {
  const open = async () => render(await AdminWorkspace({ children: <p id="held">held</p> }));

  it("are every page of it, beside the page", async () => {
    signedIn("admin");
    const page = await open();
    expect(hrefs(page, "aside nav a")).toEqual(ADMIN_LINKS.map(({ href }) => href));
    expect(page.querySelector("aside nav")?.getAttribute("aria-label")).toBe(AREAS.admin.eyebrow);
    expect(page.querySelector("#held")).not.toBeNull();
  });

  it("count the placements that wait for review by the link to them", async () => {
    signedIn("admin");
    countQueue.mockResolvedValue({
      submitted: 2,
      under_review: 1,
      published: 5,
      changes_requested: 4,
    });
    const page = await open();
    expect(texts(page, 'aside a[href="/admin/placements"]')).toEqual([`${reviewCopy.link}3`]);
    expect(countQueue).toHaveBeenCalledWith(expect.objectContaining({ userId: "one" }));
  });

  it("show no count where none wait", async () => {
    signedIn("admin");
    expect(texts(await open(), 'aside a[href="/admin/placements"]')).toEqual([reviewCopy.link]);
  });

  it("say which is on its way, and nothing when none is", async () => {
    signedIn("admin");
    expect((await open()).querySelector("aside .animate-spin")).toBeNull();
    linkStatus.mockReturnValue({ pending: true });
    const waiting = (await open()).querySelector("aside a .animate-spin");
    expect(waiting?.getAttribute("aria-hidden")).toBe("true");
  });

  it.each([
    ["/admin", "/admin"],
    ["/admin/organisations", "/admin/organisations"],
    ["/admin/organisations/o1", "/admin/organisations"],
    ["/admin/placements/p1", "/admin/placements"],
    ["/admin/settings/conditions", "/admin/settings/conditions"],
    ["/admin/settings/fees", "/admin/settings/fees"],
  ])("mark, at %s, the one for %s alone", async (at, marked) => {
    signedIn("admin");
    path.mockReturnValue(at);
    expect(hrefs(await open(), 'aside a[aria-current="page"]')).toEqual([marked]);
  });

  // They name Admin's pages, which nobody else is to be told of.
  it.each([
    ["someone not signed in", { status: "signed-out", cookies: [] }],
    ["an Admin who owes a second step", { status: "second-step-setup", userId: "one" }],
    [
      "someone with another role",
      { status: "signed-in", actor: { userId: "one", roles: ["volunteer"], emailVerified: true } },
    ],
  ])("are not sent to %s", async (_, who) => {
    visitor.mockResolvedValue(who);
    const page = await open();
    expect(page.querySelector("aside, nav")).toBeNull();
    expect(page.textContent).toBe("held");
  });
});
