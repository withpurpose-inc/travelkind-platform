// What the security forms on a person's account page do when they are sent.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitSecurity } from "@/server/security-forms";

const account = vi.hoisted(() => ({
  signOutElsewhere: vi.fn(),
  newBackupCodes: vi.fn(),
  replaceSecondStep: vi.fn(),
}));
const guard = vi.hoisted(() => vi.fn());
vi.mock("@/server/services", () => ({ getServices: () => ({ account }) }));
vi.mock("@/server/guard", () => ({ requireSignedIn: guard }));
vi.mock("@/server/session-cookies", () => ({ sentCookies: async () => "cookies" }));
vi.mock("@/server/client-address", () => ({ requestClient: async () => "client" }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("no such page");
  },
  redirect: (to: string) => {
    throw new Error(`redirected to ${to}`);
  },
}));

const sent = (intent: string, code = "123456") => {
  const form = new FormData();
  form.set("intent", intent);
  form.set("code", code);
  return submitSecurity(form);
};

beforeEach(() => vi.resetAllMocks());

describe("signing other devices out", () => {
  it("says that it is done", async () => {
    account.signOutElsewhere.mockResolvedValue({ outcome: "done" });
    await expect(sent("others")).resolves.toEqual({ othersSignedOut: true });
    expect(account.signOutElsewhere).toHaveBeenCalledExactlyOnceWith("cookies");
    expect(account.replaceSecondStep).not.toHaveBeenCalled();
  });

  it("is no page to someone who may not", async () => {
    account.signOutElsewhere.mockResolvedValue({ outcome: "denied" });
    await expect(sent("others")).rejects.toThrow("no such page");
  });
});

describe("changing the second step", () => {
  it("shows new backup codes", async () => {
    account.newBackupCodes.mockResolvedValue({ outcome: "done", done: ["a-1"] });
    await expect(sent("backup-codes")).resolves.toEqual({ backupCodes: ["a-1"] });
    expect(account.newBackupCodes).toHaveBeenCalledExactlyOnceWith("cookies", "123456", "client");
  });

  it("goes to set up a new authenticator once the old is taken away", async () => {
    account.replaceSecondStep.mockResolvedValue({ outcome: "done", done: true });
    await expect(sent("authenticator")).rejects.toThrow("redirected to /second-step");
    expect(account.replaceSecondStep).toHaveBeenCalledExactlyOnceWith(
      "cookies",
      "123456",
      "client",
    );
  });

  describe.each([
    ["backup-codes", account.newBackupCodes],
    ["authenticator", account.replaceSecondStep],
  ])("asked for with %s", (intent, use) => {
    it.each([
      ["refused", "code"],
      ["limited", "limited"],
    ])("says why not when %s", async (outcome, error) => {
      use.mockResolvedValue({ outcome });
      await expect(sent(intent)).resolves.toEqual({ error });
    });

    it("is no page to someone who may not", async () => {
      use.mockResolvedValue({ outcome: "denied" });
      await expect(sent(intent)).rejects.toThrow("no such page");
    });
  });
});

describe("either form", () => {
  it("does nothing for a button it does not have", async () => {
    await expect(sent("everything")).resolves.toEqual({});
    for (const use of Object.values(account)) expect(use).not.toHaveBeenCalled();
  });

  it("does nothing for someone not signed in", async () => {
    guard.mockRejectedValue(new Error("redirected"));
    await expect(sent("others")).rejects.toThrow("redirected");
    expect(account.signOutElsewhere).not.toHaveBeenCalled();
  });
});
