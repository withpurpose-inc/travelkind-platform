// @vitest-environment happy-dom
// The Admin users page and the page an invitation opens.
import { INVITATION_STATUSES, type ListedInvitation } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AcceptInvite from "@/app/(auth)/accept-invite/page";
import AdminUsers from "@/app/admin/users/page";
import { invitationsCopy } from "@/features/invitations/copy";
import { click, hrefs, render, texts, tones } from "../site/render";

const actions = vi.hoisted(() => ({ inviteAnAdmin: vi.fn(), withdrawAnInvitation: vi.fn() }));
const server = vi.hoisted(() => ({ requireRole: vi.fn(), hasRole: vi.fn(), list: vi.fn() }));
const visitor = vi.hoisted(() => ({ currentVisitor: vi.fn() }));
vi.mock("@/server/visitor", () => visitor);
vi.mock("@/features/account/actions", () => ({ leave: vi.fn() }));
vi.mock("@/app/admin/users/actions", () => actions);
vi.mock("@/server/guard", () => ({ requireRole: server.requireRole, hasRole: server.hasRole }));
vi.mock("@/server/services", () => ({
  getServices: () => ({ invitations: { list: server.list } }),
}));

const { invite, errors, list, accept } = invitationsCopy;

beforeEach(() => vi.resetAllMocks());

// The page, with the invitations the services list.
async function showing(invitations: ReadonlyArray<ListedInvitation> = []) {
  server.requireRole.mockResolvedValue({ userId: "u1", roles: ["admin"], emailVerified: true });
  server.list.mockResolvedValue({ outcome: "listed", invitations });
  return render(await AdminUsers());
}

const listed = (id: string, shownAs: ListedInvitation["shownAs"]): ListedInvitation => ({
  id,
  email: `${id}@example.test`,
  invitedBy: "u1",
  createdAt: new Date("2030-01-02T10:00:00Z"),
  expiresAt: new Date("2030-01-09T10:00:00Z"),
  status: shownAs === "expired" ? "pending" : shownAs,
  shownAs,
});

describe("the form that invites an Admin", () => {
  const field = (page: ParentNode) => page.querySelector<HTMLInputElement>('input[name="email"]')!;
  const send = async (page: ParentNode, typed: string) => {
    field(page).value = typed;
    await click(page.querySelector("button")!);
  };

  it("asks for an email address, and says what follows", async () => {
    const page = await showing();
    expect(field(page)).toMatchObject({ type: "email", required: true });
    expect(texts(page, "label")).toEqual([invite.label]);
    expect(page.textContent).toContain(invite.body);
    expect(texts(page, "button")).toEqual([`${invite.submit}→`]);
  });

  it("sends what was typed, and says whom the invitation went to", async () => {
    actions.inviteAnAdmin.mockResolvedValue({ invited: "guest@example.test" });
    const page = await showing();
    await send(page, "Guest@example.test");
    const [before, sent] = actions.inviteAnAdmin.mock.calls[0];
    expect(before).toEqual({});
    expect(Object.fromEntries(sent)).toEqual({ email: "Guest@example.test" });
    expect(texts(page, '[role="status"]')).toEqual([invite.sent("guest@example.test")]);
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });

  it.each(["email", "admin", "invited"] as const)(
    "says what is wrong when %s, and keeps what was typed",
    async (error) => {
      actions.inviteAnAdmin.mockResolvedValue({ error, email: "x@example.test" });
      const page = await showing();
      await send(page, "x@example.test");
      expect(texts(page, '[role="alert"]')).toEqual([errors[error]]);
      expect(field(page).value).toBe("x@example.test");
      expect(field(page).getAttribute("aria-invalid")).toBe(error === "email" ? "true" : null);
    },
  );
});

describe("the invitations that were made", () => {
  it("says there are none", async () => {
    const page = await showing([]);
    expect(page.textContent).toContain(list.none);
    expect(page.querySelector("table")).toBeNull();
  });

  it("lists each with its address, how it stands and its days", async () => {
    const page = await showing(INVITATION_STATUSES.map((status) => listed(status, status)));
    expect(texts(page, "tbody th")).toEqual(
      INVITATION_STATUSES.map((status) => `${status}@example.test`),
    );
    expect(texts(page, "tbody tr td:nth-child(2)")).toEqual(
      INVITATION_STATUSES.map((status) => list.statuses[status]),
    );
    // An address is a person's own words, and may be long.
    expect(texts(page, "tbody .whitespace-normal")).toEqual(texts(page, "tbody th"));
    expect(
      texts(page, "tbody tr:first-child td:nth-child(3), tbody tr:first-child td:nth-child(4)"),
    ).toEqual(["2 Jan 2030", "9 Jan 2030"]);
  });

  it("colours each after how it stands", async () => {
    const page = await showing(INVITATION_STATUSES.map((status) => listed(status, status)));
    const expected = { pending: "attention", accepted: "positive" };
    expect(tones(page)).toEqual(
      INVITATION_STATUSES.map((status) =>
        status === "pending" || status === "accepted" ? expected[status] : "neutral",
      ),
    );
  });

  it("offers to take back only one that can still be taken up", async () => {
    const page = await showing([
      listed("a", "pending"),
      listed("b", "accepted"),
      listed("c", "expired"),
    ]);
    const forms = [...page.querySelectorAll("form")].filter((one) =>
      one.querySelector('input[name="id"]'),
    );
    expect(forms).toHaveLength(1);
    expect(forms[0].querySelector<HTMLInputElement>('input[name="id"]')).toMatchObject({
      type: "hidden",
      value: "a",
    });
    expect(forms[0].querySelector("button")?.getAttribute("aria-label")).toBe(
      list.withdrawing("a@example.test"),
    );
  });

  it("sends the invitation's ID to take it back", async () => {
    const page = await showing([listed("a", "pending")]);
    await click(page.querySelector('form:has(input[name="id"]) button')!);
    expect(actions.withdrawAnInvitation).toHaveBeenCalledOnce();
    expect(Object.fromEntries(actions.withdrawAnInvitation.mock.calls[0][0])).toEqual({ id: "a" });
  });
});

describe("the page an invitation opens", () => {
  const opened = async (status: "signed-out" | "signed-in") => {
    const actor = { userId: "u1", roles: ["volunteer"], emailVerified: true };
    visitor.currentVisitor.mockResolvedValue({ status, actor });
    return render(await AcceptInvite());
  };

  it("says what the invitation is for, and leads to signing in, taking nothing up itself", async () => {
    const page = await opened("signed-out");
    expect(texts(page, "h1")).toEqual([accept.title]);
    expect(page.textContent).toContain(accept.body);
    expect(hrefs(page, "a")).toEqual(["/", "/sign-in"]);
    expect(page.querySelector("form")).toBeNull();
  });

  it("offers someone signed in the way out first, in place of signing in", async () => {
    const page = await opened("signed-in");
    expect(page.textContent).toContain(accept.body);
    expect(hrefs(page, "a")).toEqual(["/", "/volunteer"]);
    expect(texts(page, "form button")).toEqual(["Sign out"]);
  });
});

describe("the wording of inviting", () => {
  it("has a word for every way an invitation can stand", () => {
    expect(Object.keys(list.statuses).sort()).toEqual([...INVITATION_STATUSES].sort());
  });

  it("says how long an invitation lasts, as the rule says", () => {
    expect(invite.body).toContain("7 days");
  });
});
