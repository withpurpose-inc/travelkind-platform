// Stands in for who the request is from. Imported first by the tests that use it.
import { vi } from "vitest";

export const visitor = { currentVisitor: vi.fn() };

vi.mock("@/server/visitor", () => visitor);
