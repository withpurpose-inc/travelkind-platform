// Stands in for how the one asking stands to a list, in the tests of the pages
// anyone reads. Imported first by each.
import { vi } from "vitest";

export const saving = { savingFor: vi.fn() };

vi.mock("@/server/saving", () => saving);
