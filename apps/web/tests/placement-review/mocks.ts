// What Admin's placement pages are given, in place of the app's services and of
// Next.js. Imported before the pages.
import { vi } from "vitest";

const services = vi.hoisted(() => ({
  directory: { organisations: { named: vi.fn() } },
  placements: { queue: vi.fn(), forReview: vi.fn(), countQueue: vi.fn() },
  wording: { form: vi.fn() },
}));
vi.mock("@/server/guard", async () => (await import("../admin-guard")).adminGuard);
vi.mock("@/server/services", () => ({ getServices: () => services }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/placements",
  notFound: () => {
    throw new Error("no such page");
  },
}));

export { services };
