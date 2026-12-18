// @vitest-environment happy-dom
// Admin's first page gives its overview what the app holds.
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminHome from "@/app/admin/page";
import { conditionsCopy } from "@/features/conditions/copy";
import { feesCopy } from "@/features/fees/copy";
import { listed } from "../admin-applications/listed";
import { render, texts } from "../site/render";

const services = vi.hoisted(() => ({ counts: vi.fn(), list: vi.fn() }));
const current = vi.hoisted(() => vi.fn());
const fee = vi.hoisted(() => vi.fn());
const queue = vi.hoisted(() => vi.fn());
const sent = vi.hoisted(() => ({ countOverview: vi.fn(), overview: vi.fn() }));
vi.mock("@/server/guard", async () => (await import("../admin-guard")).adminGuard);
vi.mock("@/server/services", () => ({
  getServices: () => ({
    directory: { organisations: { ...services, named: async () => [] } },
    applications: { read: sent },
    organisations: { conditions: { current } },
    fees: { current: fee },
    placements: { countQueue: queue },
  }),
}));

const found = {
  items: [{ id: "o1", status: "draft", details: { organisation_name: "Held Trust" } }],
  page: 1,
  hasMore: false,
};

beforeEach(() => {
  vi.resetAllMocks();
  services.counts.mockResolvedValue({ active: 5, ready_to_sign: 3, draft: 8 });
  services.list.mockResolvedValue(found);
  queue.mockResolvedValue({ submitted: 2, under_review: 1, published: 4 });
  current.mockResolvedValue({ outcome: "current" });
  fee.mockResolvedValue({ outcome: "current" });
  sent.countOverview.mockResolvedValue({ submitted: 1, selected: 2 });
  sent.overview.mockResolvedValue({
    page: { items: [listed()], page: 1, hasMore: false },
    placements: [listed().placement],
  });
});

describe("Admin's first page", () => {
  it("shows how many organisations there are, and the newest", async () => {
    const page = await render(await AdminHome());
    // The placements waiting for review come first.
    expect(texts(page, "strong")).toEqual(["3", "3", "5", "3", "8"]);
    expect(page.textContent).toContain("Held Trust");
    expect(services.list).toHaveBeenCalledWith(expect.anything(), 1);
  });

  it("counts every application sent, and lists the latest", async () => {
    const page = await render(await AdminHome());
    expect(page.textContent).toContain("APP-005");
    expect(sent.overview).toHaveBeenCalledWith(expect.anything(), 1);
  });

  it("says nothing of the conditions while there is a current version", async () => {
    const page = await render(await AdminHome());
    expect(
      page.querySelector(`section[aria-label="${conditionsCopy.admin.missing.title}"]`),
    ).toBeNull();
  });

  it("warns that Hosts cannot sign while no version is current", async () => {
    current.mockResolvedValue({ outcome: "none" });
    const page = await render(await AdminHome());
    expect(
      page.querySelector(`section[aria-label="${conditionsCopy.admin.missing.title}"]`),
    ).not.toBeNull();
  });

  it("says nothing of the fee while one has taken effect", async () => {
    const page = await render(await AdminHome());
    expect(page.querySelector(`section[aria-label="${feesCopy.admin.missing.title}"]`)).toBeNull();
  });

  it("warns that Volunteers cannot commit while no fee has taken effect", async () => {
    fee.mockResolvedValue({ outcome: "none" });
    const page = await render(await AdminHome());
    expect(
      page.querySelector(`section[aria-label="${feesCopy.admin.missing.title}"]`),
    ).not.toBeNull();
  });

  it("fails rather than show an overview that was refused the fee", async () => {
    fee.mockResolvedValue({ outcome: "denied" });
    await expect(AdminHome()).rejects.toThrow("refused to an Admin");
  });

  it("fails rather than show an overview that was refused the conditions", async () => {
    current.mockResolvedValue({ outcome: "denied" });
    await expect(AdminHome()).rejects.toThrow("refused to an Admin");
  });

  it.each([
    ["counts", services.counts],
    ["list", services.list],
    ["queue", queue],
    ["count of applications", sent.countOverview],
    ["applications", sent.overview],
  ])("fails rather than show an overview with no %s", async (_, refused) => {
    refused.mockResolvedValue(undefined);
    await expect(AdminHome()).rejects.toThrow("refused to an Admin");
  });
});
