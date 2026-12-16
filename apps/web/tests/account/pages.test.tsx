// @vitest-environment happy-dom
// The account pages: their forms, and what frames them.
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EnterCode, * as enterCode from "@/app/(auth)/enter-code/page";
import SignIn, * as signIn from "@/app/(auth)/sign-in/page";
import SignUp, * as signUp from "@/app/(auth)/sign-up/page";
import { accountCopy } from "@/features/account/copy";
import { hrefs, render, texts } from "../site/render";
import { asked, openAccount } from "./open-pages";
import { alerts, buttons, field, send } from "./page-helpers";

const actions = vi.hoisted(() => ({
  createAccount: vi.fn(),
  askForSignInCode: vi.fn(),
  enterCode: vi.fn(),
  sendNewCode: vi.fn(),
  leave: vi.fn(),
}));
const server = vi.hoisted(() => ({ currentVisitor: vi.fn(), pendingAddress: vi.fn() }));

vi.mock("@/server/visitor", () => server);
vi.mock("@/server/pending-sign-in", () => server);

vi.mock("@/app/(auth)/actions", () => actions);
vi.mock("@/features/account/actions", () => actions);
vi.mock("next/navigation", () => ({ usePathname: () => "/sign-in" }));

beforeEach(() => vi.resetAllMocks());

const open = openAccount(server);

describe("the page that asked for a sign-in", () => {
  it("is carried by the form, to be gone back to", async () => {
    server.currentVisitor.mockResolvedValue({ status: "signed-out", cookies: [] });
    const shown = await render(await SignIn(asked({ next: "/host?tab=1" })));
    const carried = shown.querySelector<HTMLInputElement>('input[name="next"]');
    expect(carried).toMatchObject({ type: "hidden", value: "/host?tab=1" });
  });

  it("is carried by the sign-up form too, and along to the other form", async () => {
    server.currentVisitor.mockResolvedValue({ status: "signed-out", cookies: [] });
    const next = "/placements/records-7";
    const shown = await render(await SignUp(asked({ next })));
    const carried = shown.querySelector<HTMLInputElement>('input[name="next"]');
    expect(carried).toMatchObject({ type: "hidden", value: next });
    expect(hrefs(shown, "nav a")).toEqual([
      "/sign-up?next=%2Fplacements%2Frecords-7",
      "/sign-in?next=%2Fplacements%2Frecords-7",
    ]);
    const signIn = await render(await SignIn(asked({ next })));
    expect(hrefs(signIn, "nav a")).toEqual(hrefs(shown, "nav a"));
  });

  it("is carried by no form where none asked", async () => {
    const shown = await open.signIn();
    expect(shown.querySelector('input[name="next"]')).toBeNull();
    const signUp = await open.signUp("volunteer");
    expect(signUp.querySelector('input[name="next"]')).toBeNull();
    expect(hrefs(signUp, "nav a")).toEqual(["/sign-up", "/sign-in"]);
  });
});

// Each stage's title, with what marks the one that is now.
const stages = (page: ParentNode) =>
  [...page.querySelectorAll("ol li")].map((stage) => [
    stage.lastElementChild?.textContent,
    stage.getAttribute("aria-current"),
  ]);

describe("the stages of signing in", () => {
  const { email, code, done } = accountCopy.stages;

  it.each([
    ["sign-in", () => open.signIn()],
    ["sign-up", () => open.signUp("volunteer")],
  ])("begin with the address on %s, and name no second step", async (_, show) => {
    expect(stages(await show())).toEqual([
      [email, "step"],
      [code, null],
    ]);
  });

  it("are at the code once one was asked for, the address behind", async () => {
    expect(stages(await open.enterCode())).toEqual([
      [`${email} ${done}`, null],
      [code, "step"],
    ]);
  });

  it("are not shown to someone who has asked for no code", async () => {
    server.pendingAddress.mockResolvedValue(undefined);
    expect(stages(await render(await EnterCode()))).toEqual([]);
  });
});

describe("the sign-in form", () => {
  it("asks for an email address, and says what happens next", async () => {
    const page = await open.signIn();
    expect(field(page, "email")).toMatchObject({ type: "email", required: true });
    expect(texts(page, "label")).toEqual([accountCopy.email.label]);
    // The button's arrow is for the eye alone.
    expect(texts(page, 'button [aria-hidden="true"]')).toEqual(["→"]);
    expect(page.textContent).toContain(accountCopy.signIn.next);
    expect(alerts(page)).toEqual([]);
  });

  it.each(["email", "limited"] as const)("shows what is wrong: %s", async (error) => {
    actions.askForSignInCode.mockResolvedValue({ error, email: "typed@example.test" });
    const page = await open.signIn();
    await send(page, 0, { email: "typed@example.test" });
    expect(actions.askForSignInCode).toHaveBeenCalledOnce();
    expect(actions.askForSignInCode.mock.calls[0][1].get("email")).toBe("typed@example.test");
    expect(alerts(page)).toEqual([accountCopy.errors[error]]);
    expect(field(page, "email").value).toBe("typed@example.test");
    const named = field(page, "email").getAttribute("aria-describedby");
    expect(named).toBe(error === "email" ? page.querySelector('[role="alert"]')!.id : null);
    const marked = field(page, "email").getAttribute("aria-invalid");
    expect(marked).toBe(error === "email" ? "true" : null);
  });

  it("says it is on its way, and takes no second sending meanwhile", async () => {
    let answer = () => {};
    actions.askForSignInCode.mockReturnValue(
      new Promise((resolve) => (answer = () => resolve({}))),
    );
    const page = await open.signIn();
    await send(page, 0, { email: "typed@example.test" });
    expect(buttons(page)[0]).toMatchObject({ disabled: true });
    expect(buttons(page)[0].textContent).toContain(accountCopy.sending);
    await act(async () => answer());
    expect(buttons(page)[0]).toMatchObject({ disabled: false });
  });
});

describe("the registration form", () => {
  const checked = (page: ParentNode) =>
    page.querySelector<HTMLInputElement>('input[name="role"]:checked')?.value;

  it.each(["volunteer", "host_member"] as const)("opens with %s chosen", async (chosen) => {
    const page = await open.signUp(chosen);
    expect(checked(page)).toBe(chosen);
    expect(texts(page, "legend")).toEqual([accountCopy.register.roleLegend]);
    expect(page.querySelectorAll('input[name="role"]')).toHaveLength(2);
  });

  it("holds each role's words", async () => {
    const page = await open.signUp("volunteer");
    for (const role of ["volunteer", "host_member"] as const) {
      const { submit, next } = accountCopy.register.roles[role];
      expect(page.textContent).toContain(submit);
      expect(page.textContent).toContain(next);
    }
  });

  it("sends the role chosen, and keeps it when something is wrong", async () => {
    actions.createAccount.mockResolvedValue({ error: "role", role: "host_member", email: "a@b.c" });
    const page = await open.signUp("volunteer");
    page.querySelector<HTMLInputElement>('input[value="host_member"]')!.checked = true;
    await send(page, 0, { email: "a@b.c" });
    expect(actions.createAccount.mock.calls[0][1].get("role")).toBe("host_member");
    expect(checked(page)).toBe("host_member");
    expect(alerts(page)).toEqual([accountCopy.errors.role]);
    expect(page.querySelector("fieldset")?.getAttribute("aria-invalid")).toBe("true");
  });
});

describe("the code form", () => {
  it("asks for the code as a phone offers it from the message", async () => {
    const page = await open.enterCode();
    expect(field(page, "code").getAttribute("autocomplete")).toBe("one-time-code");
    expect(field(page, "code").getAttribute("inputmode")).toBe("numeric");
    expect(field(page, "code").getAttribute("maxlength")).toBeNull();
  });

  it("says that a code was refused", async () => {
    actions.enterCode.mockResolvedValue({ error: "code" });
    const page = await open.enterCode();
    await send(page, 0, { code: "000000" });
    expect(actions.enterCode.mock.calls[0][1].get("code")).toBe("000000");
    expect(alerts(page)).toEqual([accountCopy.errors.code]);
    expect(field(page, "code").getAttribute("aria-invalid")).toBe("true");
    expect(actions.sendNewCode).not.toHaveBeenCalled();
  });

  it("asks for a new one without needing a code, and says so", async () => {
    actions.sendNewCode.mockResolvedValue({ sent: true });
    const page = await open.enterCode();
    await send(page, 1);
    expect(actions.sendNewCode).toHaveBeenCalledOnce();
    expect(actions.enterCode).not.toHaveBeenCalled();
    expect(texts(page, '[role="status"]')).toEqual([accountCopy.code.sentAgain]);
  });

  it("takes no second asking while the first is on its way", async () => {
    let answer = () => {};
    actions.sendNewCode.mockReturnValue(
      new Promise((resolve) => (answer = () => resolve({ sent: true }))),
    );
    const page = await open.enterCode();
    await send(page, 1);
    expect(buttons(page)[1]).toMatchObject({ disabled: true, textContent: accountCopy.sending });
    // The other form is not on its way.
    expect(buttons(page)[0]).toMatchObject({ disabled: false });
    await act(async () => answer());
    expect(buttons(page)[1]).toMatchObject({
      disabled: false,
      textContent: accountCopy.code.again,
    });
  });

  it("says why no new one was sent", async () => {
    actions.sendNewCode.mockResolvedValue({ error: "limited" });
    const page = await open.enterCode();
    await send(page, 1);
    expect(alerts(page)).toEqual([accountCopy.errors.limited]);
    expect(texts(page, '[role="status"]')).toEqual([]);
  });
});

describe("the account pages", () => {
  it.each([
    ["sign-up", () => open.signUp("volunteer"), "signUp"],
    ["sign-in", () => open.signIn(), "signIn"],
  ] as const)("mark the form that is open on %s, among links to both", async (_, page, mode) => {
    const shown = await page();
    expect(hrefs(shown, "nav a")).toEqual(["/sign-up", "/sign-in"]);
    expect(texts(shown, 'a[aria-current="page"]')).toEqual([accountCopy.modes[mode]]);
    expect(texts(shown, "h1")).toEqual(["Start withyour purpose."]);
    expect(shown.textContent).toContain(accountCopy.platform.admin);
    expect(shown.textContent).toContain(accountCopy.legal);
  });

  it("are titled, and made whole for each request that they depend on", () => {
    expect([signUp.metadata, signIn.metadata, enterCode.metadata]).toEqual([
      { title: accountCopy.titles.signUp },
      { title: accountCopy.titles.signIn },
      { title: accountCopy.titles.enterCode },
    ]);
    expect([signUp.instant, signIn.instant, enterCode.instant]).toEqual([false, false, false]);
  });

  it("name the address a code was asked for, and the ways on", async () => {
    const shown = await open.enterCode();
    expect(texts(shown, "h1")).toEqual([accountCopy.code.title]);
    expect(shown.textContent).toContain(accountCopy.code.sentTo("person@example.test"));
    expect(hrefs(shown, "a")).toEqual(["/sign-in", "/sign-up"]);
  });

  it("say to ask for a code first when none was, and offer no field", async () => {
    server.pendingAddress.mockResolvedValue(undefined);
    const shown = await render(await EnterCode());
    expect(shown.textContent).toContain(accountCopy.code.none);
    expect(shown.querySelectorAll("input, button")).toHaveLength(0);
    expect(hrefs(shown, "a")).toEqual(["/sign-in", "/sign-in"]);
  });

  describe.each([
    ["sign-in", () => SignIn(asked())],
    ["sign-up", () => SignUp(asked())],
  ])("on %s, to someone signed in", (_, page) => {
    const actor = { userId: "one", roles: ["volunteer", "admin"], emailVerified: true };

    it("offer their areas and a way out, and no form", async () => {
      server.currentVisitor.mockResolvedValue({ status: "signed-in", actor });
      const shown = await render(await page());
      // The one that answers for most comes first.
      expect(hrefs(shown, "h2 ~ div ul a")).toEqual(["/admin", "/volunteer"]);
      expect(texts(shown, "h2 ~ div ul a")[0]).toContain("Open TravelKind Admin dashboard");
      expect(shown.textContent).not.toContain(accountCopy.signedIn.setUp);
      expect(shown.querySelectorAll("input, nav a")).toHaveLength(0);
      await send(shown);
      expect(actions.leave).toHaveBeenCalledOnce();
    });

    it("offer someone still to set up their second step that, and the way out", async () => {
      server.currentVisitor.mockResolvedValue({ status: "second-step-setup" });
      const shown = await render(await page());
      expect(shown.textContent).toContain(accountCopy.signedIn.setUp);
      expect(texts(shown, "a")).toContain(`${accountCopy.signedIn.setUpLink}→`);
      expect(hrefs(shown, "a")).toContain("/second-step");
      expect(hrefs(shown, "h2 ~ div ul a")).toEqual([]);
      await send(shown);
      expect(actions.leave).toHaveBeenCalledOnce();
    });
  });
});

describe("pages kept beside one another", () => {
  it("give every field a name of its own, which its label points to", async () => {
    const pages = [await open.signUp("volunteer"), await open.signIn(), await open.enterCode()];
    const fields = pages.flatMap((page) => [
      ...page.querySelectorAll<HTMLInputElement>('input:not([type="radio"], [type="hidden"])'),
    ]);
    expect(fields).toHaveLength(3);
    expect(new Set(fields.map(({ id }) => id)).size).toBe(3);
    for (const field of fields) expect(field.labels).toHaveLength(1);
  });
});
