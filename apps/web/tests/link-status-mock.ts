// What a test puts in place of Next.js's knowledge of a link on its way, which
// there is no router to give. Imported first by each.
import { vi } from "vitest";

export const linkStatus = vi.fn(() => ({ pending: false }));

vi.mock("next/link", async (actual) => ({
  ...(await actual<typeof import("next/link")>()),
  useLinkStatus: linkStatus,
}));
