// @vitest-environment happy-dom
// Admin's first page gives its overview what the app holds.
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminHome from "@/app/admin/page";
import { render, texts } from "../site/render";

const services = vi.hoisted(() => ({ counts: vi.fn(), list: vi.fn() }));
const queue = vi.hoisted(() => vi.fn());
vi.mock("@/server/guard", async () => (await import("../admin-guard")).adminGuard);
vi.mock("@/server/services", () => ({
  getServices: () => ({
    directory: { organisations: services },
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
});

describe("Admin's first page", () => {
  it("shows how many organisations there are, and the newest", async () => {
    const page = await render(await AdminHome());
    // The placements waiting for review come first.
    expect(texts(page, "strong")).toEqual(["3", "5", "3", "8"]);
    expect(page.textContent).toContain("Held Trust");
    expect(services.list).toHaveBeenCalledWith(expect.anything(), 1);
  });

  it.each([
    ["counts", services.counts],
    ["list", services.list],
    ["queue", queue],
  ])("fails rather than show an overview with no %s", async (_, refused) => {
    refused.mockResolvedValue(undefined);
    await expect(AdminHome()).rejects.toThrow("refused to an Admin");
  });
});
