// Stands in for how the one asking stands to applying, in the tests of the pages
// anyone reads. Imported first by each.
import { vi } from "vitest";

export const applying = { applyingFor: vi.fn() };

vi.mock("@/server/applying", () => applying);
