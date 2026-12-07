// What the forms on a person's account page do when they are sent.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitName, submitNewAddress } from "@/server/own-account-forms";

const account = vi.hoisted(() => ({
  saveName: vi.fn(),
  askForNewAddressCode: vi.fn(),
  confirmNewAddress: vi.fn(),
}));
const cookies = vi.hoisted(() => ({ sentCookies: vi.fn(), keepCookies: vi.fn() }));
const refresh = vi.hoisted(() => vi.fn());
const guard = vi.hoisted(() => vi.fn());
vi.mock("@/server/services", () => ({ getServices: () => ({ account }) }));
vi.mock("@/server/guard", () => ({ requireSignedIn: guard }));
vi.mock("@/server/session-cookies", () => cookies);
vi.mock("@/server/client-address", () => ({ requestClient: async () => "client" }));
vi.mock("next/cache", () => ({ refresh }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("no such page");
  },
}));

const SENT = { session: "one" };
const ACTOR = { userId: "one", roles: ["volunteer"], emailVerified: true };

const filled = (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
};
const sent = (fields: Record<string, string>) => submitNewAddress(filled(fields));
const ask = () => sent({ intent: "ask", email: " new@example.test " });
const confirm = () => sent({ intent: "confirm", email: "new@example.test", code: "123456" });

beforeEach(() => {
  vi.resetAllMocks();
  guard.mockResolvedValue(ACTOR);
  cookies.sentCookies.mockResolvedValue(SENT);
});

describe("asking for the code to a new address", () => {
  it("says where it was sent", async () => {
    account.askForNewAddressCode.mockResolvedValue({ outcome: "sent" });
    await expect(ask()).resolves.toEqual({
      sentTo: "new@example.test",
      typed: " new@example.test ",
    });
    expect(account.askForNewAddressCode).toHaveBeenCalledExactlyOnceWith(
      SENT,
      " new@example.test ",
      "client",
    );
    expect(account.confirmNewAddress).not.toHaveBeenCalled();
  });

  it.each([
    ["invalid", "email"],
    ["same", "same"],
    ["limited", "limited"],
    ["sign-in-again", "signInAgain"],
  ])("says why not when it is %s", async (outcome, error) => {
    account.askForNewAddressCode.mockResolvedValue({ outcome });
    await expect(ask()).resolves.toEqual({ error, typed: " new@example.test " });
  });
});

describe("confirming a new address", () => {
  it("keeps the sign-in it is given, and draws the page again", async () => {
    const given = [{ name: "session", value: "after" }];
    account.confirmNewAddress.mockResolvedValue({ outcome: "changed", cookies: given });
    await expect(confirm()).resolves.toEqual({ changed: true });
    expect(account.confirmNewAddress).toHaveBeenCalledExactlyOnceWith(
      SENT,
      { email: "new@example.test", code: "123456" },
      "client",
    );
    expect(cookies.keepCookies).toHaveBeenCalledExactlyOnceWith(given);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it.each([
    ["refused", "code"],
    ["limited", "limited"],
    ["sign-in-again", "signInAgain"],
  ])("keeps asking for the code when it is %s", async (outcome, error) => {
    account.confirmNewAddress.mockResolvedValue({ outcome });
    await expect(confirm()).resolves.toEqual({
      error,
      sentTo: "new@example.test",
      typed: "new@example.test",
    });
    expect(cookies.keepCookies).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("either form", () => {
  it.each([
    ["asking", ask, account.askForNewAddressCode],
    ["confirming", confirm, account.confirmNewAddress],
  ])("is no page to someone who may not: %s", async (_, send, use) => {
    use.mockResolvedValue({ outcome: "denied" });
    await expect(send()).rejects.toThrow("no such page");
  });

  it("does nothing for someone not signed in", async () => {
    guard.mockRejectedValue(new Error("redirected"));
    await expect(confirm()).rejects.toThrow("redirected");
    expect(account.confirmNewAddress).not.toHaveBeenCalled();
  });
});

const named = (fields: Record<string, string>) => submitName(filled(fields));

describe("sending a name", () => {
  it("saves it for whoever is signed in, and draws the page again", async () => {
    account.saveName.mockResolvedValue({ outcome: "saved" });
    await expect(named({ name: " Ada ", version: "3" })).resolves.toEqual({ saved: true });
    expect(guard).toHaveBeenCalledWith("/account");
    expect(account.saveName).toHaveBeenCalledExactlyOnceWith(ACTOR, " Ada ", 3);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("keeps what was typed when it can't be used", async () => {
    account.saveName.mockResolvedValue({ outcome: "invalid" });
    await expect(named({ name: "x", version: "1" })).resolves.toEqual({
      error: "name",
      typed: "x",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("draws what is saved now when the account moved on", async () => {
    account.saveName.mockResolvedValue({ outcome: "stale" });
    await expect(named({ name: "Ada" })).resolves.toEqual({ error: "stale", typed: "Ada" });
    expect(account.saveName).toHaveBeenCalledWith(ACTOR, "Ada", 0);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("is no page to someone who may not", async () => {
    account.saveName.mockResolvedValue({ outcome: "denied" });
    await expect(named({ name: "Ada", version: "1" })).rejects.toThrow("no such page");
  });

  it("saves nothing for someone not signed in", async () => {
    guard.mockRejectedValue(new Error("redirected"));
    await expect(named({ name: "Ada", version: "1" })).rejects.toThrow("redirected");
    expect(account.saveName).not.toHaveBeenCalled();
  });
});
