// What a Host's placement pages are given, in place of the app's services and of
// Next.js. Imported before the pages.
import { vi } from "vitest";

const services = vi.hoisted(() => ({
  organisations: { own: vi.fn(), signature: vi.fn() },
  placements: {
    own: vi.fn(),
    countOwn: vi.fn(),
    listOwn: vi.fn(),
    feeNote: vi.fn(),
    submit: vi.fn(),
    images: { list: vi.fn() },
  },
  forms: { form: vi.fn() },
  // No one has applied: the candidates have tests of their own.
  applications: {
    read: { countCandidates: async () => ({}), candidateGroups: async () => [] },
  },
}));
vi.mock("@/server/guard", async () => (await import("../host-guard")).hostGuard);
vi.mock("@/server/services", () => ({ getServices: () => services }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/host/placements",
  notFound: () => {
    throw new Error("no such page");
  },
}));

export { services };
