// What the organisation form does when a section is sent.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitSection } from "@/server/organisation-forms";
import { formWith } from "../form-data";

const organisations = vi.hoisted(() => ({ save: vi.fn() }));

vi.mock("@/server/services", () => ({
  getServices: () => ({ app: { url: "https://app.example.test" }, organisations }),
}));

const ACTOR = { userId: "u1", roles: ["host_member"], emailVerified: true };
const LINK = "https://app.example.test/host/organisation/review";
const sent = formWith;
const SECTION = {
  "tk.section": "one",
  "tk.form_version": "2",
  "tk.record_version": "5",
  name: "Trust",
};

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(ACTOR);
});

describe("the organisation form's sections", () => {
  it("are saved as the person signed in, by what was typed alone, with the versions and the link", async () => {
    organisations.save.mockResolvedValue({ outcome: "saved" });
    await expect(submitSection(sent(SECTION))).resolves.toEqual({ saved: true });
    expect(guard.requireRole).toHaveBeenCalledWith("host_member", "/host/organisation");
    expect(organisations.save).toHaveBeenCalledWith(
      ACTOR,
      { version: 2, sections: ["one"], entries: { name: "Trust" }, recordVersion: 5 },
      LINK,
    );
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("drop what is no text, such as a file, and read no version for a first save", async () => {
    organisations.save.mockResolvedValue({ outcome: "saved" });
    await submitSection(sent({ ...SECTION, "tk.record_version": "", upload: new Blob(["x"]) }));
    const [, submission] = organisations.save.mock.calls[0];
    expect(submission.entries).toEqual({ name: "Trust" });
    expect(submission.recordVersion).toBeUndefined();
  });

  it("send a name given several times, as ticked choices are, as one entry", async () => {
    organisations.save.mockResolvedValue({ outcome: "saved" });
    const form = sent(SECTION);
    for (const value of ["", "one", "two"]) form.append("areas", value);
    await submitSection(form);
    expect(organisations.save.mock.calls[0][1].entries).toEqual({
      name: "Trust",
      areas: "\none\ntwo",
    });
  });

  it.each(["", "-1", "1.5", "abc"])(
    "name no form version when the form says %j",
    async (version) => {
      organisations.save.mockResolvedValue({ outcome: "other_version" });
      await submitSection(sent({ ...SECTION, "tk.form_version": version }));
      expect(organisations.save.mock.calls[0][1].version).toBe(0);
    },
  );

  it("say what is wrong by field, with what was typed, and show nothing new", async () => {
    organisations.save.mockResolvedValue({
      outcome: "refused",
      findings: [{ key: "name", problem: "required" }],
    });
    await expect(submitSection(sent(SECTION))).resolves.toEqual({
      problems: { name: "required" },
      entries: { name: "Trust" },
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it.each(["stale", "other_version"] as const)(
    "are shown again when %s, with what was typed",
    async (outcome) => {
      organisations.save.mockResolvedValue({ outcome });
      await expect(submitSection(sent(SECTION))).resolves.toEqual({
        stale: outcome,
        entries: { name: "Trust" },
      });
      expect(cache.refresh).toHaveBeenCalledOnce();
    },
  );

  it("are no page to someone who may not save them", async () => {
    organisations.save.mockResolvedValue({ outcome: "denied" });
    await expect(submitSection(sent(SECTION))).rejects.toThrow("no such page");
  });

  it("ask nothing of core for someone the guard sends away", async () => {
    guard.requireRole.mockRejectedValue(new Error("no such page"));
    await expect(submitSection(sent(SECTION))).rejects.toThrow();
    expect(organisations.save).not.toHaveBeenCalled();
  });

  it("read something that is no form as empty", async () => {
    organisations.save.mockResolvedValue({ outcome: "other_version" });
    await submitSection(undefined as unknown as FormData);
    expect(organisations.save.mock.calls[0][1]).toMatchObject({ entries: {}, sections: [""] });
  });
});
