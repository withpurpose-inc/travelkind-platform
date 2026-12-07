// What the second step's forms do when they are sent.
import { account } from "./forms-mocks";
import { describe, expect, it } from "vitest";
import { qrPicture } from "@/server/qr-picture";
import { submitSecondStep, submitSecondStepSetup } from "@/server/second-step-forms";
import { CLIENT, cookie, formWith, goesTo, kept, pending } from "./forms-support";
import { request } from "./request";

const WAITING = "email=admin%40example.test&next=%2Fadmin%2Fpeople&secondStep=1";
const FRESH = cookie("session", "after");
const SHOWN = { uri: "otpauth://totp/x?secret=ABC", backupCodes: ["one", "two"] };

const signedInAs = (...roles: string[]) =>
  account.currentSession.mockResolvedValue({ status: "signed-in", actor: { roles } });

describe("passing the second step", () => {
  const form = (fields: Record<string, string> = {}) =>
    formWith({ kind: "authenticator", code: "123456", ...fields });

  it("finishes the sign-in, and goes to the page asked for", async () => {
    pending(WAITING);
    signedInAs("admin");
    account.passSecondStep.mockResolvedValue({ outcome: "signed-in", cookies: [FRESH] });
    await goesTo("/admin/people", submitSecondStep(form()));
    expect(account.passSecondStep).toHaveBeenCalledWith(
      expect.objectContaining({ session: "old" }),
      { kind: "authenticator", code: "123456" },
      CLIENT,
    );
    expect(request.jar.get("session")).toBe("after");
    expect(kept()).toBeUndefined();
  });

  it("takes a backup code as it is", async () => {
    pending(WAITING);
    signedInAs("admin");
    account.passSecondStep.mockResolvedValue({ outcome: "signed-in", cookies: [FRESH] });
    await goesTo("/admin/people", submitSecondStep(form({ kind: "backup", code: "abc-123" })));
    expect(account.passSecondStep.mock.calls[0][1]).toEqual({ kind: "backup", code: "abc-123" });
  });

  it.each([
    ["refused", "secondStep"],
    ["limited", "limited"],
  ])("says why not when %s, and keeps everything as it was", async (outcome, error) => {
    pending(WAITING);
    account.passSecondStep.mockResolvedValue({ outcome });
    await expect(submitSecondStep(form())).resolves.toEqual({ error });
    expect(request.set).toEqual([]);
    expect(kept()).toBe(WAITING);
  });

  it.each(["", "email", "Authenticator", "authenticator "])(
    "does not ask the provider about a code of the kind %j",
    async (kind) => {
      pending(WAITING);
      await expect(submitSecondStep(form({ kind }))).resolves.toEqual({ error: "secondStep" });
      expect(account.passSecondStep).not.toHaveBeenCalled();
    },
  );

  it.each([[undefined], ["email=admin%40example.test&next=%2Fadmin"]])(
    "goes back to sign in when no sign-in waits for it: %j",
    async (held) => {
      if (held) pending(held);
      await goesTo("/sign-in", submitSecondStep(form()));
      expect(account.passSecondStep).not.toHaveBeenCalled();
    },
  );
});

describe("setting the second step up", () => {
  const start = () => formWith({ intent: "start" });
  const confirm = (code = "123456") => formWith({ intent: "confirm", code });
  const before = { setup: SHOWN };

  it("starts it, and shows what an authenticator app needs", async () => {
    account.startSecondStep.mockResolvedValue({
      outcome: "started",
      setup: { setupUri: SHOWN.uri, backupCodes: SHOWN.backupCodes },
    });
    await expect(submitSecondStepSetup({}, start())).resolves.toEqual({
      setup: SHOWN,
      qr: qrPicture(SHOWN.uri),
    });
    expect(account.startSecondStep).toHaveBeenCalledWith(
      expect.objectContaining({ session: "old" }),
      CLIENT,
    );
    expect(account.confirmSecondStep).not.toHaveBeenCalled();
  });

  it.each([
    ["refused", "setup"],
    ["limited", "limited"],
  ])("says why not when starting is %s", async (outcome, error) => {
    account.startSecondStep.mockResolvedValue({ outcome });
    await expect(submitSecondStepSetup({}, start())).resolves.toEqual({ error });
  });

  it("confirms it with the code, and goes to the page asked for", async () => {
    pending(WAITING);
    signedInAs("admin");
    account.confirmSecondStep.mockResolvedValue({ outcome: "confirmed", cookies: [FRESH] });
    await goesTo("/admin/people", submitSecondStepSetup(before, confirm()));
    expect(account.confirmSecondStep).toHaveBeenCalledWith(
      expect.objectContaining({ session: "old" }),
      "123456",
      CLIENT,
      "",
    );
    expect(request.jar.get("session")).toBe("after");
    expect(kept()).toBeUndefined();
  });

  it.each([
    ["refused", "setupCode"],
    ["limited", "limited"],
  ])("says why not when confirming is %s, and shows what it showed", async (outcome, error) => {
    pending(WAITING);
    account.confirmSecondStep.mockResolvedValue({ outcome });
    // The code to scan is drawn again, whatever came back as one.
    const forged = { ...before, qr: { size: 1, path: "M0 0" } };
    await expect(submitSecondStepSetup(forged, confirm())).resolves.toEqual({
      error,
      name: "",
      setup: SHOWN,
      qr: qrPicture(SHOWN.uri),
    });
    expect(request.set).toEqual([]);
    expect(kept()).toBe(WAITING);
  });

  it("passes on the name given, and keeps it in view when it can't be used", async () => {
    pending(WAITING);
    account.confirmSecondStep.mockResolvedValue({ outcome: "invalid-name" });
    const form = formWith({ intent: "confirm", code: "123456", name: "Ada" });
    await expect(submitSecondStepSetup(before, form)).resolves.toEqual({
      error: "name",
      name: "Ada",
      setup: SHOWN,
      qr: qrPicture(SHOWN.uri),
    });
    expect(account.confirmSecondStep).toHaveBeenCalledWith(
      expect.anything(),
      "123456",
      CLIENT,
      "Ada",
    );
    expect(request.set).toEqual([]);
  });

  it.each([["start"], ["confirm"]])(
    "goes to the page that says so when %s is denied",
    async (intent) => {
      account.startSecondStep.mockResolvedValue({ outcome: "denied" });
      account.confirmSecondStep.mockResolvedValue({ outcome: "denied" });
      const form = intent === "start" ? start() : confirm();
      await goesTo("/second-step", submitSecondStepSetup(before, form));
    },
  );

  it.each([
    ["nothing", {}],
    ["no address to run", { setup: { ...SHOWN, uri: "javascript:alert(1)" } }],
    ["codes that are not text", { setup: { ...SHOWN, backupCodes: [1] } }],
  ])("asks nothing to confirm without what was shown: %s", async (_, given) => {
    await expect(submitSecondStepSetup(given as typeof before, confirm())).resolves.toEqual({});
    expect(account.confirmSecondStep).not.toHaveBeenCalled();
  });
});
