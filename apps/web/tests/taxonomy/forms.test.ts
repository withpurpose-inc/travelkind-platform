// What the forms of the lists page do when they are sent.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitTermAdded, submitTermRenamed, submitTermStanding } from "@/server/taxonomy-forms";
import { taxonomyCopy } from "@/features/taxonomy/copy";
import { formWith } from "../form-data";

const taxonomy = vi.hoisted(() => ({
  add: vi.fn(),
  rename: vi.fn(),
  retire: vi.fn(),
  restore: vi.fn(),
}));
vi.mock("@/server/services", () => ({ getServices: () => ({ taxonomy }) }));

const ADMIN = { userId: "a1", roles: ["admin"], emailVerified: true };
const term = { id: "t1", label: "Health" };
const shown = { id: "t1", version: "3" };

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(ADMIN);
});

describe("the form that adds a term", () => {
  const typed = { kind: "expertise", label: "Water" };

  it("asks as the Admin signed in, and says what was added", async () => {
    taxonomy.add.mockResolvedValue({ outcome: "added", term });
    await expect(submitTermAdded(formWith(typed))).resolves.toEqual({
      done: taxonomyCopy.admin.add.done("Health"),
    });
    expect(guard.requireRole).toHaveBeenCalledWith("admin", "/admin/settings/taxonomy");
    expect(taxonomy.add).toHaveBeenCalledWith(ADMIN, "expertise", "Water");
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("says what is wrong, with what was typed", async () => {
    taxonomy.add.mockResolvedValue({ outcome: "invalid", problem: "duplicate" });
    await expect(submitTermAdded(formWith(typed))).resolves.toEqual({
      problem: "duplicate",
      typed: "Water",
    });
  });

  it("says the list changed, when another term took the key at the same moment", async () => {
    taxonomy.add.mockResolvedValue({ outcome: "stale" });
    await expect(submitTermAdded(formWith(typed))).resolves.toEqual({ problem: "stale" });
  });

  it("is no page to someone who may not, whatever the guard let by", async () => {
    taxonomy.add.mockResolvedValue({ outcome: "denied" });
    await expect(submitTermAdded(formWith(typed))).rejects.toThrow("no such page");
  });

  it.each(["", "colour", "constructor"])("asks nothing of a list named %j", async (kind) => {
    await expect(submitTermAdded(formWith({ ...typed, kind }))).rejects.toThrow("no such page");
    expect(taxonomy.add).not.toHaveBeenCalled();
  });
});

describe("the form that renames a term", () => {
  const typed = { ...shown, label: "Global health" };

  it("asks for the term as it was shown, and says the name is saved", async () => {
    taxonomy.rename.mockResolvedValue({ outcome: "changed", term });
    await expect(submitTermRenamed(formWith(typed))).resolves.toEqual({
      done: taxonomyCopy.admin.list.renamed,
    });
    expect(taxonomy.rename).toHaveBeenCalledWith(ADMIN, { id: "t1", version: 3 }, "Global health");
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("says nothing of a name that was not changed", async () => {
    taxonomy.rename.mockResolvedValue({ outcome: "unchanged" });
    await expect(submitTermRenamed(formWith(typed))).resolves.toEqual({ done: undefined });
  });

  it("says what is wrong, keeping what was typed, and reads the page again", async () => {
    taxonomy.rename.mockResolvedValue({ outcome: "invalid", problem: "required" });
    await expect(submitTermRenamed(formWith({ ...typed, label: " " }))).resolves.toEqual({
      problem: "required",
      typed: " ",
    });
  });

  it.each(["stale", "none"])("says the list changed where the outcome is %s", async (outcome) => {
    taxonomy.rename.mockResolvedValue({ outcome });
    await expect(submitTermRenamed(formWith(typed))).resolves.toEqual({ problem: "stale" });
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("is no page to someone who may not", async () => {
    taxonomy.rename.mockResolvedValue({ outcome: "denied" });
    await expect(submitTermRenamed(formWith(typed))).rejects.toThrow("no such page");
  });

  it("sends what a form that holds nothing holds", async () => {
    taxonomy.rename.mockResolvedValue({ outcome: "stale" });
    await submitTermRenamed(formWith({}));
    expect(taxonomy.rename).toHaveBeenCalledWith(ADMIN, { id: "", version: 0 }, "");
  });
});

describe("the form that retires or restores a term", () => {
  it("retires when it is told to, and restores otherwise", async () => {
    taxonomy.retire.mockResolvedValue({ outcome: "changed", term });
    taxonomy.restore.mockResolvedValue({ outcome: "changed", term });
    await submitTermStanding(formWith({ ...shown, to: "retired" }));
    expect(taxonomy.retire).toHaveBeenCalledWith(ADMIN, { id: "t1", version: 3 });
    expect(taxonomy.restore).not.toHaveBeenCalled();
    await submitTermStanding(formWith({ ...shown, to: "offered" }));
    expect(taxonomy.restore).toHaveBeenCalledWith(ADMIN, { id: "t1", version: 3 });
    expect(cache.refresh).toHaveBeenCalledTimes(2);
  });

  it("says what is wrong, as where a restored term's words are offered already", async () => {
    taxonomy.restore.mockResolvedValue({ outcome: "invalid", problem: "duplicate" });
    await expect(submitTermStanding(formWith({ ...shown, to: "offered" }))).resolves.toEqual({
      problem: "duplicate",
      typed: "",
    });
  });

  it("says the list changed from an old page, and is no page to someone who may not", async () => {
    taxonomy.retire.mockResolvedValue({ outcome: "stale" });
    await expect(submitTermStanding(formWith({ ...shown, to: "retired" }))).resolves.toEqual({
      problem: "stale",
    });
    taxonomy.retire.mockResolvedValue({ outcome: "denied" });
    await expect(submitTermStanding(formWith({ ...shown, to: "retired" }))).rejects.toThrow(
      "no such page",
    );
  });
});
