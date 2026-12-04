// @vitest-environment happy-dom
// Admin's first page gives its overview what the app holds.
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminHome from "@/app/admin/page";
import { render, texts } from "../site/render";

const services = vi.hoisted(() => ({ counts: vi.fn(), list: vi.fn() }));
vi.mock("@/server/guard", async () => (await import("../admin-guard")).adminGuard);
vi.mock("@/server/services", () => ({
  getServices: () => ({ directory: { organisations: services } }),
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
});

describe("Admin's first page", () => {
  it("shows how many organisations there are, and the newest", async () => {
    const page = await render(await AdminHome());
    expect(texts(page, "strong")).toEqual(["5", "3", "8"]);
    expect(page.textContent).toContain("Held Trust");
    expect(services.list).toHaveBeenCalledWith(expect.anything(), 1);
  });

  it.each(["counts", "list"] as const)(
    "fails rather than show an overview with no %s",
    async (refused) => {
      services[refused].mockResolvedValue(undefined);
      await expect(AdminHome()).rejects.toThrow("refused to an Admin");
    },
  );
});
