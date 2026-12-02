// What the forms of the Host conditions do when they are sent.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitChoice, submitSigning, submitVersion } from "@/server/conditions-forms";
import { formWith } from "../form-data";

const organisations = vi.hoisted(() => ({
  sign: vi.fn(),
  conditions: { make: vi.fn(), choose: vi.fn() },
}));

vi.mock("@/server/services", () => ({
  getServices: () => ({ app: { url: "https://app.example.test/" }, organisations }),
}));

const ADMIN = { userId: "a1", roles: ["admin"], emailVerified: true };
const HOST = { userId: "h1", roles: ["host_member"], emailVerified: true };

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockImplementation(async (role: string) => (role === "admin" ? ADMIN : HOST));
});

describe("the form that adds a version", () => {
  const form = formWith({ label: "2030 v1", body: "Words.", current: "on" });

  it("asks as the Admin signed in, with what was typed, and says what was added", async () => {
    organisations.conditions.make.mockResolvedValue({
      outcome: "made",
      version: { label: "2030 v1" },
    });
    await expect(submitVersion(form)).resolves.toEqual({ made: "2030 v1" });
    expect(guard.requireRole).toHaveBeenCalledWith("admin", "/admin/settings/conditions");
    expect(organisations.conditions.make).toHaveBeenCalledWith(ADMIN, {
      label: "2030 v1",
      body: "Words.",
      isCurrent: true,
    });
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("makes a version current only when the box was ticked", async () => {
    organisations.conditions.make.mockResolvedValue({ outcome: "made", version: { label: "x" } });
    await submitVersion(formWith({ label: "x", body: "y" }));
    expect(organisations.conditions.make.mock.calls[0][1].isCurrent).toBe(false);
  });

  it("says what is wrong, with what was typed, and shows nothing new", async () => {
    organisations.conditions.make.mockResolvedValue({ outcome: "invalid" });
    await expect(submitVersion(formWith({ label: "", body: "Words." }))).resolves.toEqual({
      error: "invalid",
      label: "",
      body: "Words.",
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it("is no page to someone who may not, whatever the guard let by", async () => {
    organisations.conditions.make.mockResolvedValue({ outcome: "denied" });
    await expect(submitVersion(form)).rejects.toThrow("no such page");
  });
});

describe("the form that chooses the current version", () => {
  it("asks as the Admin signed in, and shows the list afresh", async () => {
    organisations.conditions.choose.mockResolvedValue({ outcome: "chosen" });
    await submitChoice(formWith({ id: "c2" }));
    expect(organisations.conditions.choose).toHaveBeenCalledWith(ADMIN, "c2");
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("asks nothing of core for someone the guard sends away", async () => {
    guard.requireRole.mockRejectedValue(new Error("no such page"));
    await expect(submitChoice(formWith({ id: "c2" }))).rejects.toThrow();
    expect(organisations.conditions.choose).not.toHaveBeenCalled();
  });
});

describe("the form that signs", () => {
  const form = formWith({ version: "c9", signatory: "A. Person", acknowledged: "on" });

  it("asks as the Host signed in, with the version shown, and goes to the dashboard", async () => {
    organisations.sign.mockResolvedValue({ outcome: "signed" });
    await expect(submitSigning(form)).rejects.toThrow("redirected to /host");
    expect(guard.requireRole).toHaveBeenCalledWith("host_member", "/host/organisation/sign");
    expect(organisations.sign).toHaveBeenCalledWith(
      HOST,
      { conditionsVersionId: "c9", signatoryName: "A. Person", acknowledged: true },
      "https://app.example.test/host",
    );
  });

  it("goes to the dashboard too when it was signed already", async () => {
    organisations.sign.mockResolvedValue({ outcome: "already_active" });
    await expect(submitSigning(form)).rejects.toThrow("redirected to /host");
  });

  it("takes a box not ticked as no acknowledgement", async () => {
    organisations.sign.mockResolvedValue({ outcome: "invalid", field: "acknowledged" });
    await expect(submitSigning(formWith({ version: "c9", signatory: "A" }))).resolves.toEqual({
      error: "acknowledged",
      signatoryName: "A",
    });
    expect(organisations.sign.mock.calls[0][1].acknowledged).toBe(false);
  });

  it.each([
    [{ outcome: "invalid", field: "signatory" }, "signatory", false],
    [{ outcome: "incomplete", findings: [] }, "incomplete", false],
    [{ outcome: "no_conditions" }, "no_conditions", false],
    [{ outcome: "not_current" }, "not_current", true],
    [{ outcome: "stale" }, "not_current", true],
  ])("says why not, with the name typed: %j", async (result, error, refreshed) => {
    organisations.sign.mockResolvedValue(result);
    await expect(submitSigning(form)).resolves.toEqual({ error, signatoryName: "A. Person" });
    expect(cache.refresh).toHaveBeenCalledTimes(refreshed ? 1 : 0);
  });

  it("is no page to someone who may not, and asks nothing for someone sent away", async () => {
    organisations.sign.mockResolvedValue({ outcome: "denied" });
    await expect(submitSigning(form)).rejects.toThrow("no such page");
    guard.requireRole.mockRejectedValue(new Error("no such page"));
    organisations.sign.mockClear();
    await expect(submitSigning(form)).rejects.toThrow();
    expect(organisations.sign).not.toHaveBeenCalled();
  });
});
