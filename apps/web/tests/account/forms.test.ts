// What each sign-in form does when it is sent.
import { account } from "./forms-mocks";
import { describe, expect, it } from "vitest";
import {
  submitCode,
  submitNewCode,
  submitRegistration,
  submitSignIn,
  submitSignOut,
} from "@/server/account-forms";
import { PENDING_COOKIE } from "@/server/pending-sign-in";
import { currentVisitor } from "@/server/visitor";
import { CLIENT, cookie, formWith, goesTo, kept, pending } from "./forms-support";
import { request } from "./request";

const EMAIL = "person@example.test";
const SENT = { outcome: "sent" };
describe("the registration form", () => {
  const form = () => formWith({ email: ` ${EMAIL} `, role: "host_member" });

  it("asks for a code and goes to enter it, remembering whose", async () => {
    account.register.mockResolvedValue(SENT);
    await goesTo("/enter-code", submitRegistration(form()));
    expect(account.register).toHaveBeenCalledWith(
      { email: ` ${EMAIL} `, role: "host_member" },
      CLIENT,
    );
    expect(kept()).toBe("email=person%40example.test&role=host_member");
  });

  it("remembers the page to come back to, where it may be gone back to", async () => {
    account.register.mockResolvedValue(SENT);
    const asking = (next: string) =>
      submitRegistration(formWith({ email: EMAIL, role: "volunteer", next }));
    await goesTo("/enter-code", asking("/placements/records-7"));
    expect(kept()).toBe(
      "email=person%40example.test&role=volunteer&next=%2Fplacements%2Frecords-7",
    );
    await goesTo("/enter-code", asking("//elsewhere.example/placements/a"));
    expect(kept()).toBe("email=person%40example.test&role=volunteer");
  });

  it.each([
    [{ outcome: "invalid", field: "email" }, "email"],
    [{ outcome: "invalid", field: "role" }, "role"],
    [{ outcome: "limited" }, "limited"],
  ])("says what is wrong, with what was typed: %j", async (result, error) => {
    account.register.mockResolvedValue(result);
    await expect(submitRegistration(form())).resolves.toEqual({
      error,
      email: ` ${EMAIL} `,
      role: "host_member",
    });
    expect(kept()).toBeUndefined();
  });

  it("reads a field that is missing, or a file, as empty", async () => {
    account.register.mockResolvedValue({ outcome: "invalid", field: "email" });
    await submitRegistration(formWith({ email: new Blob(["x"]) }));
    expect(account.register).toHaveBeenCalledWith({ email: "", role: "" }, CLIENT);
  });
});

describe("the sign-in form", () => {
  it("remembers the page that asked for the sign-in", async () => {
    account.askForCode.mockResolvedValue(SENT);
    await goesTo("/enter-code", submitSignIn(formWith({ email: EMAIL, next: "/host" })));
    expect(kept()).toBe("email=person%40example.test&next=%2Fhost");
  });

  it.each(["//elsewhere.example/host", "/privacy", `/host?${"&".repeat(1000)}`, ""])(
    "keeps no page outside the role areas, nor one too long for its cookie: %#",
    async (next) => {
      account.askForCode.mockResolvedValue(SENT);
      await goesTo("/enter-code", submitSignIn(formWith({ email: EMAIL, next })));
      expect(kept()).toBe("email=person%40example.test");
    },
  );

  it("asks for a code and goes to enter it, with no role", async () => {
    account.askForCode.mockResolvedValue(SENT);
    await goesTo("/enter-code", submitSignIn(formWith({ email: `${EMAIL} ` })));
    expect(account.askForCode).toHaveBeenCalledWith(`${EMAIL} `, CLIENT);
    expect(kept()).toBe("email=person%40example.test");
  });

  it.each([
    [{ outcome: "invalid", field: "email" }, "email"],
    [{ outcome: "limited" }, "limited"],
  ])("says what is wrong: %j", async (result, error) => {
    account.askForCode.mockResolvedValue(result);
    await expect(submitSignIn(formWith({ email: "x" }))).resolves.toEqual({ error, email: "x" });
    expect(kept()).toBeUndefined();
  });
});

describe("the code form", () => {
  const form = () => formWith({ code: "123 456" });
  const NEW = cookie("session", "new");

  const signedInAs = (...roles: string[]) =>
    account.currentSession.mockResolvedValue({ status: "signed-in", actor: { roles } });

  it("keeps the new cookies and forgets the code's address once signed in", async () => {
    pending("email=person%40example.test&role=volunteer");
    signedInAs("volunteer");
    account.confirmCode.mockResolvedValue({ outcome: "signed-in", cookies: [NEW] });
    await goesTo("/volunteer", submitCode(form()));
    expect(account.confirmCode).toHaveBeenCalledWith(
      { email: EMAIL, role: "volunteer", code: "123 456" },
      { session: "old", [PENDING_COOKIE]: "email=person%40example.test&role=volunteer" },
      CLIENT,
    );
    expect(request.jar.get("session")).toBe("new");
    expect(kept()).toBeUndefined();
  });

  it("goes to the second step, keeping the page asked for, when that is what is left", async () => {
    pending("email=person%40example.test&next=%2Fadmin");
    account.confirmCode.mockResolvedValue({ outcome: "second-step-needed", cookies: [NEW] });
    await goesTo("/second-step", submitCode(form()));
    expect(request.jar.get("session")).toBe("new");
    expect(kept()).toBe("email=person%40example.test&next=%2Fadmin&secondStep=1");
    // Nothing asks who the sign-in is: it has no session yet.
    expect(account.currentSession).not.toHaveBeenCalled();
  });

  it.each([
    ["the page asked for, in an area they hold", "%2Fvolunteer%2Fsaved", "/volunteer/saved"],
    ["their first area, for a page in an area they don't hold", "%2Fadmin", "/host"],
    ["their first area, for another site's page", "%2F%2Felsewhere.example", "/host"],
  ])("goes on to %s", async (_, next, to) => {
    pending(`email=person%40example.test&next=${next}`);
    signedInAs("volunteer", "host_member");
    account.confirmCode.mockResolvedValue({ outcome: "signed-in", cookies: [NEW] });
    await goesTo(to, submitCode(form()));
    // Asked with the cookies the sign-in set.
    expect(account.currentSession).toHaveBeenCalledWith(
      expect.objectContaining({ session: "new" }),
    );
  });

  it("goes to set the second step up, keeping the page asked for, where it is owed", async () => {
    pending("email=person%40example.test&next=%2Fadmin");
    account.currentSession.mockResolvedValue({ status: "second-step-setup" });
    account.confirmCode.mockResolvedValue({ outcome: "signed-in", cookies: [NEW] });
    await goesTo("/second-step", submitCode(form()));
    expect(kept()).toBe("email=person%40example.test&next=%2Fadmin&secondStep=1");
  });

  it("goes to sign in again where the sign-in has ended already", async () => {
    pending("email=person%40example.test&next=%2Fadmin");
    account.currentSession.mockResolvedValue({ status: "signed-out" });
    account.confirmCode.mockResolvedValue({ outcome: "signed-in", cookies: [NEW] });
    await goesTo("/sign-in", submitCode(form()));
    expect(kept()).toBeUndefined();
  });

  it.each([
    ["refused", "code"],
    ["limited", "limited"],
  ])("says why not when %s, and keeps everything as it was", async (outcome, error) => {
    pending("email=person%40example.test");
    account.confirmCode.mockResolvedValue({ outcome });
    await expect(submitCode(form())).resolves.toEqual({ error });
    expect(request.set).toEqual([]);
  });

  it("goes back to the start when no code was asked for", async () => {
    await goesTo("/sign-in", submitCode(form()));
    expect(account.confirmCode).not.toHaveBeenCalled();
  });
});

describe("asking for a new code", () => {
  it("registers again with the role that was chosen", async () => {
    pending("email=person%40example.test&role=volunteer");
    account.register.mockResolvedValue(SENT);
    await expect(submitNewCode()).resolves.toEqual({ sent: true });
    expect(account.register).toHaveBeenCalledWith({ email: EMAIL, role: "volunteer" }, CLIENT);
    expect(account.askForCode).not.toHaveBeenCalled();
    expect(kept()).toBe("email=person%40example.test&role=volunteer");
  });

  it("asks to sign in again when no role was chosen", async () => {
    pending("email=person%40example.test");
    account.askForCode.mockResolvedValue(SENT);
    await expect(submitNewCode()).resolves.toEqual({ sent: true });
    expect(account.askForCode).toHaveBeenCalledWith(EMAIL, CLIENT);
    expect(account.register).not.toHaveBeenCalled();
  });

  it.each([
    [{ outcome: "limited" }, "limited"],
    [{ outcome: "invalid", field: "email" }, "email"],
  ])("says why not: %j", async (result, error) => {
    pending("email=nonsense");
    account.askForCode.mockResolvedValue(result);
    await expect(submitNewCode()).resolves.toEqual({ error });
    expect(request.set).toEqual([]);
  });

  it("goes back to the start when no code was asked for", async () => {
    await goesTo("/sign-in", submitNewCode());
  });

  it("sends no new code once the code was entered and the second step is what is left", async () => {
    pending("email=person%40example.test&secondStep=1");
    await goesTo("/sign-in", submitNewCode());
    expect(account.askForCode).not.toHaveBeenCalled();
    expect(account.register).not.toHaveBeenCalled();
  });
});

describe("an action called without a form", () => {
  // An action is an address anyone can call, with anything at all.
  const calls = [undefined, null, "person@example.test", { email: EMAIL }];

  it.each(calls)("reads %j as a form with nothing in it", async (sent) => {
    // Only "unknown" can say that what arrives need not be what the type says.
    const form = sent as unknown as FormData;
    account.register.mockResolvedValue({ outcome: "invalid", field: "email" });
    account.askForCode.mockResolvedValue({ outcome: "invalid", field: "email" });
    account.confirmCode.mockResolvedValue({ outcome: "refused" });
    pending("email=person%40example.test");
    await expect(submitRegistration(form)).resolves.toMatchObject({ error: "email" });
    await expect(submitSignIn(form)).resolves.toMatchObject({ error: "email" });
    await expect(submitCode(form)).resolves.toEqual({ error: "code" });
    expect(account.register).toHaveBeenCalledWith({ email: "", role: "" }, CLIENT);
    expect(account.askForCode).toHaveBeenCalledWith("", CLIENT);
    expect(account.confirmCode.mock.calls[0][0]).toMatchObject({ code: "" });
  });
});

describe("signing out", () => {
  it("ends the session, drops its cookies and anything pending", async () => {
    pending("email=person%40example.test");
    account.signOut.mockResolvedValue([{ ...cookie("session", ""), maxAgeSeconds: 0 }]);
    await goesTo("/sign-in", submitSignOut());
    expect(account.signOut).toHaveBeenCalledWith(expect.objectContaining({ session: "old" }));
    expect([...request.jar.keys()]).toEqual([]);
  });
});

describe("who a page is from", () => {
  it("is asked of the sign-in rules with the request's cookies", async () => {
    account.currentSession.mockResolvedValue({ status: "signed-out", cookies: [] });
    await expect(currentVisitor()).resolves.toEqual({ status: "signed-out", cookies: [] });
    expect(account.currentSession).toHaveBeenCalledWith({ session: "old" });
  });
});
