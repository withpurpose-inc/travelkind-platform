// What the tests of the forms that act for a signed-in role put in place of the
// guard, of Next.js's cache and of its "no such page". Imported first by each.
import { vi } from "vitest";

export const guard = { requireRole: vi.fn(), actorWith: vi.fn() };
export const cache = { refresh: vi.fn() };

vi.mock("@/server/guard", () => guard);
vi.mock("next/cache", () => cache);
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirected to ${to}`);
  },
  notFound: () => {
    throw new Error("no such page");
  },
}));
