// @vitest-environment happy-dom
// The second step's page: setting it up, and passing it to finish a sign-in.
import { beforeEach, describe, expect, it, vi } from "vitest";
import SecondStep from "@/app/(auth)/second-step/page";
import { accountCopy } from "@/features/account/copy";
import { BACKUP_FILE } from "@/features/account/second-step-setup";
import { click, hrefs, render, texts } from "../site/render";
import { alerts, buttons, field, send } from "./page-helpers";

const actions = vi.hoisted(() => ({ passSecondStep: vi.fn(), setUpSecondStep: vi.fn() }));
const visitor = vi.hoisted(() => ({ currentVisitor: vi.fn() }));
const pending = vi.hoisted(() => ({ readPending: vi.fn() }));

vi.mock("@/server/visitor", () => visitor);
vi.mock("@/server/pending-sign-in", () => pending);
vi.mock("@/app/(auth)/actions", () => actions);
vi.mock("next/navigation", () => ({ usePathname: () => "/second-step" }));

beforeEach(() => vi.resetAllMocks());

describe("the second step page", () => {
  const { secondStep } = accountCopy;
  const kinds = (page: ParentNode) =>
    [...page.querySelectorAll<HTMLInputElement>('input[name="kind"]')].map((input) => input.value);

  async function showing(who: object, waiting?: object) {
    visitor.currentVisitor.mockResolvedValue(who);
    pending.readPending.mockResolvedValue(waiting);
    return render(await SecondStep());
  }
  // Types the code into the form of the button, as there is one for each kind.
  async function sendCode(page: ParentNode, button: number, code: string) {
    const form = buttons(page)[button].closest("form");
    form!.querySelector<HTMLInputElement>('input[name="code"]')!.value = code;
    await click(buttons(page)[button]);
  }
  const waiting = () => showing({ status: "signed-out", cookies: [] }, { secondStep: true });
  const owing = (named = true) => showing({ status: "second-step-setup", userId: "one", named });

  it("asks a sign-in that waits for a code from the app, or a backup code", async () => {
    actions.passSecondStep.mockResolvedValue({});
    const page = await waiting();
    expect(texts(page, "h1")).toEqual([secondStep.title]);
    expect(kinds(page)).toEqual(["authenticator", "backup"]);
    expect(texts(page, "label")).toEqual([secondStep.enter.label, secondStep.enter.backupLabel]);
    // The way to begin again, which a sign-in at its limit is told to take.
    expect(texts(page, "p a")).toContain(secondStep.enter.again);
    expect(hrefs(page, "p a")).toContain("/sign-in");
    await sendCode(page, 1, "abc-123");
    const [state, sent] = actions.passSecondStep.mock.calls[0];
    expect(state).toEqual({});
    expect(Object.fromEntries(sent)).toEqual({ kind: "backup", code: "abc-123" });
  });

  it("sets the backup code aside until it is wanted", async () => {
    const page = await waiting();
    const aside = page.querySelector("details")!;
    expect(texts(page, "summary span")[0]).toBe(secondStep.enter.backupSummary);
    expect(aside.open).toBe(false);
    expect(aside.querySelector('input[value="backup"]')).not.toBeNull();
    expect(aside.querySelector('input[value="authenticator"]')).toBeNull();
  });

  it.each([
    [1, true],
    [0, false],
  ])("opens it only for what its own form is told: button %i", async (button, open) => {
    actions.passSecondStep.mockResolvedValue({ error: "secondStep" });
    const page = await waiting();
    await sendCode(page, button, "1");
    expect(page.querySelector("details")!.open).toBe(open);
  });

  it("shows the second step as the last of three stages", async () => {
    const page = await waiting();
    const stages = [...page.querySelectorAll("ol li")];
    expect(stages.map((stage) => stage.getAttribute("aria-current"))).toEqual([null, null, "step"]);
    expect(stages[2].lastElementChild?.textContent).toBe(secondStep.title);
  });

  it("takes a code typed from elsewhere, digits first for the app's", async () => {
    const page = await waiting();
    const boxes = [...page.querySelectorAll<HTMLInputElement>('input[name="code"]')];
    expect(boxes.map((box) => box.getAttribute("autocomplete"))).toEqual([
      "one-time-code",
      "one-time-code",
    ]);
    expect(boxes.map((box) => box.getAttribute("inputmode"))).toEqual(["numeric", null]);
    expect(boxes.every((box) => box.required)).toBe(true);
  });

  it.each([
    ["authenticator", 0, "secondStep"],
    ["backup", 1, "secondStep"],
    ["authenticator", 0, "limited"],
  ] as const)("tells the %s form alone what is wrong: %s", async (_, button, error) => {
    actions.passSecondStep.mockResolvedValue({ error });
    const page = await waiting();
    await sendCode(page, button, "1");
    expect(alerts(page)).toEqual([accountCopy.errors[error]]);
    expect(page.querySelectorAll('[aria-invalid="true"]')).toHaveLength(
      error === "limited" ? 0 : 1,
    );
  });

  it("offers an Admin who owes a second step the means to set it up", async () => {
    const page = await owing();
    expect(page.querySelector('input[name="intent"]')).toMatchObject({ value: "start" });
    expect(texts(page, "p")).toContain(secondStep.setUp.body);
    expect(texts(page, "button")).toEqual([`${secondStep.setUp.start}→`]);
    actions.setUpSecondStep.mockResolvedValue({});
    await send(page);
    expect(actions.setUpSecondStep).toHaveBeenCalledOnce();
    expect(Object.fromEntries(actions.setUpSecondStep.mock.calls[0][1])).toEqual({
      intent: "start",
    });
  });

  const qr = { size: 21, path: "M1 1L2 1L2 2Z" };

  it("shows the code to scan, the backup codes and a way to confirm, once started", async () => {
    const uri = "otpauth://totp/x?secret=KEY123";
    actions.setUpSecondStep.mockResolvedValueOnce({
      setup: { uri, backupCodes: ["one-1", "two-2"] },
      qr,
    });
    const page = await owing();
    await send(page);
    expect(texts(page, "h2 span:last-child")).toEqual([
      secondStep.setUp.keyTitle,
      secondStep.setUp.backupTitle,
      secondStep.setUp.confirmTitle,
    ]);
    expect(page.querySelector('svg[role="img"]')?.getAttribute("aria-label")).toBe(
      secondStep.setUp.qrLabel,
    );
    expect(page.querySelector("svg path")?.getAttribute("d")).toBe(qr.path);
    expect(hrefs(page, "a")).toContain(uri);
    // The typed key is the fallback, set aside until it is wanted.
    const aside = page.querySelector("details")!;
    expect(aside.open).toBe(false);
    expect(texts(aside, "summary span")[0]).toBe(secondStep.setUp.typeInstead);
    expect(texts(aside, "button")).toEqual([secondStep.setUp.copyKey]);
    const download = page.querySelector("a[download]")!;
    expect(download.getAttribute("download")).toBe(BACKUP_FILE);
    expect(decodeURIComponent(download.getAttribute("href")!)).toContain("one-1\ntwo-2\n");
    expect(texts(page, "button")).toContain(secondStep.setUp.copyCodes);
    expect(texts(page, "dt")).toEqual([secondStep.setUp.keyLabel]);
    expect(texts(page, "dd")).toEqual(["KEY123"]);
    expect(texts(page, "ul li")).toEqual(["one-1", "two-2"]);
    expect(page.querySelector('input[name="intent"]')).toMatchObject({ value: "confirm" });
    expect(field(page, "code")).toMatchObject({ required: true, inputMode: "numeric" });
  });

  it.each([
    ["has no name", false, ["code", "name"]],
    ["has one", true, ["code"]],
  ])("asks for a name with the code of an Admin who %s", async (_, named, asked) => {
    const setup = { uri: "otpauth://totp/x?secret=KEY123", backupCodes: ["one-1"] };
    actions.setUpSecondStep.mockResolvedValueOnce({ setup, qr });
    const page = await owing(named);
    await send(page);
    const form = page.querySelector('input[name="code"]')!.closest("form")!;
    const fields = [...form.querySelectorAll<HTMLInputElement>("input:not([type=hidden])")];
    expect(fields.map(({ name }) => name).sort()).toEqual(asked);
    // Never one that has to be given.
    expect(fields.filter(({ name }) => name === "name").every(({ required }) => !required)).toBe(
      true,
    );
  });

  it("marks the name, and keeps what was typed, when it can't be used", async () => {
    const setup = { uri: "otpauth://totp/x?secret=KEY123", backupCodes: ["one-1"] };
    actions.setUpSecondStep
      .mockResolvedValueOnce({ setup, qr })
      .mockResolvedValueOnce({ error: "name", name: "Ada", setup, qr });
    const page = await owing(false);
    await send(page);
    await send(page, buttons(page).length - 1, { code: "000000" });
    expect(alerts(page)).toEqual([accountCopy.errors.name]);
    const marked = page.querySelector<HTMLInputElement>('[aria-invalid="true"]')!;
    expect([marked.name, marked.value]).toEqual(["name", "Ada"]);
  });

  it("keeps showing them after a code that was refused, and says so", async () => {
    const setup = { uri: "otpauth://totp/x?secret=KEY123", backupCodes: ["one-1"] };
    actions.setUpSecondStep
      .mockResolvedValueOnce({ setup, qr })
      .mockResolvedValueOnce({ error: "setupCode", setup, qr });
    const page = await owing();
    await send(page);
    await send(page, buttons(page).length - 1, { code: "000000" });
    const [before, sent] = actions.setUpSecondStep.mock.calls[1];
    expect(before).toEqual({ setup, qr });
    expect(Object.fromEntries(sent)).toEqual({ intent: "confirm", code: "000000" });
    expect(alerts(page)).toEqual([accountCopy.errors.setupCode]);
    expect(page.textContent).toContain("KEY123");
  });

  it("says why starting did not work", async () => {
    actions.setUpSecondStep.mockResolvedValue({ error: "setup" });
    const page = await owing();
    await send(page);
    expect(alerts(page)).toEqual([accountCopy.errors.setup]);
    expect(buttons(page)).toHaveLength(1);
  });

  it.each([
    ["someone signed out with nothing waiting", { status: "signed-out", cookies: [] }, undefined],
    ["someone signed out whose code was entered long ago", { status: "signed-out" }, {}],
    [
      "someone signed in",
      { status: "signed-in", actor: { roles: ["admin"] } },
      { secondStep: true },
    ],
  ])("has nothing to enter for %s", async (_, visitor, pending) => {
    const page = await showing(visitor, pending);
    expect(texts(page, "p")).toEqual([secondStep.none]);
    expect(hrefs(page, "a")).toEqual(["/sign-in", "/sign-in"]);
    expect(buttons(page)).toEqual([]);
  });
});
