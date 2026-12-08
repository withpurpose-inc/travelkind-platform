// @vitest-environment happy-dom
// Admin's read-only log of the messages.
import { beforeEach, describe, expect, it, vi } from "vitest";
import Notifications from "@/app/admin/notifications/page";
import { directoryCopy } from "@/features/directory/copy";
import { hrefs, render, texts, tones } from "../site/render";

const services = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/guard", async () => (await import("../admin-guard")).adminGuard);
vi.mock("@/server/services", () => ({
  getServices: () => ({ directory: { notifications: services.log } }),
}));

const { notifications: log } = directoryCopy;
const asked = (query: Record<string, string> = {}) => ({ searchParams: Promise.resolve(query) });

beforeEach(() => vi.resetAllMocks());

describe("the log of messages", () => {
  const row = (
    id: string,
    status: "queued" | "sent" | "failed" | "suppressed",
    error?: string,
  ) => ({
    id,
    eventType: `event.${id}`,
    role: "volunteer",
    purpose: "action",
    status,
    createdAt: new Date("2030-01-02T10:30:00Z"),
    error,
  });

  it("shows what became of each message, and the error where there was one", async () => {
    services.log.mockResolvedValue({
      items: [row("a", "failed", "550 refused"), row("b", "sent")],
      page: 1,
      hasMore: false,
    });
    const page = await render(await Notifications(asked() as never));
    expect(texts(page, "tbody th")).toEqual(["event.a", "event.b"]);
    expect(texts(page, "tbody tr:first-child td")).toEqual([
      "volunteer",
      log.statuses.failed,
      "2 Jan 2030, 10:30",
      "550 refused",
    ]);
    expect(texts(page, "tbody tr:last-child td")[3]).toBe("—");
    expect(tones(page)).toEqual(["negative", "positive"]);
    expect(page.querySelector("form, button, input")).toBeNull();
  });

  it("colours a message that waits, and one held back", async () => {
    services.log.mockResolvedValue({
      items: [row("a", "queued"), row("b", "suppressed")],
      page: 1,
      hasMore: false,
    });
    expect(tones(await render(await Notifications(asked() as never)))).toEqual([
      "progress",
      "neutral",
    ]);
  });

  it("says there are none, and pages like the other list", async () => {
    services.log.mockResolvedValue({ items: [], page: 1, hasMore: false });
    expect((await render(await Notifications(asked() as never))).textContent).toContain(log.none);
    services.log.mockResolvedValue({ items: [row("a", "sent")], page: 2, hasMore: true });
    const page = await render(await Notifications(asked({ page: "2" }) as never));
    expect(hrefs(page, "nav a")).toEqual([
      "/admin/notifications?page=1",
      "/admin/notifications?page=3",
    ]);
    services.log.mockResolvedValue(undefined);
    expect((await render(await Notifications(asked() as never))).textContent).toContain(log.none);
  });
});
