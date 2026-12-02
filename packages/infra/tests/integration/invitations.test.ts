// Inviting an Admin, from the invitation to the first sign-in, on a database and
// a queue as the app has them (docs/02, ADR-03).
import {
  askForCode,
  confirmCode,
  currentSession,
  inviteAdmin,
  makeFirstAdmin,
  withdrawInvitation,
  type Actor,
  type SentCookies,
} from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { mailMatching } from "../../../../tools/mail-catcher";
import { keep } from "../contracts/auth-provider/subject";
import { accountApp } from "./account-app";

const app = accountApp();
const CLIENT = "203.0.113.7";
const LINK = "https://app.example.test/accept-invite";
const PATIENCE = { timeout: 15_000, interval: 200 };

// An Admin who is saved, and who has passed the second step as far as inviting
// goes.
async function anAdmin() {
  const email = app.address();
  await makeFirstAdmin(app.dependencies())(email);
  const [{ id }] = await app.rows<{ id: string }>(`SELECT id FROM "user" WHERE email = '${email}'`);
  const actor: Actor = { userId: id, roles: ["admin"], emailVerified: true };
  return { actor, email };
}

const invite = (actor: Actor, email: string) => inviteAdmin(app.dependencies())(actor, email, LINK);
const invitations = () =>
  app.rows<{ email: string; status: string }>(
    "SELECT email, status FROM admin_invitation ORDER BY created_at",
  );
const history = () =>
  app.rows<{ action: string; actor_role: string }>(
    "SELECT action, actor_role FROM audit_event WHERE entity_type = 'admin_invitation' ORDER BY at, action",
  );
// What was saved to send to the address, and how each message stands.
const messages = (email: string) =>
  app.rows<{ status: string }>(
    `SELECT status FROM notification WHERE recipient_email = '${email}' ORDER BY created_at`,
  );

// The text of the first message to the address.
const firstMessage = (address: string) =>
  vi.waitFor(async () => {
    const [found] = await mailMatching(`to:"${address}"`).caught();
    if (!found) throw new Error("Nothing has arrived");
    return found.Text;
  }, PATIENCE);

async function signInWithCode(email: string) {
  await askForCode(app.dependencies())(email, CLIENT);
  const code = await app.nextCode(email);
  const result = await confirmCode(app.dependencies())({ email, code }, {}, CLIENT);
  const sent: SentCookies = "cookies" in result ? keep({}, result.cookies) : {};
  return { result, sent };
}

describe("an invited address", () => {
  it("is emailed the link, then signs in with a code, and is an Admin who owes a second step", async () => {
    const { actor } = await anAdmin();
    const guest = app.address();
    await expect(invite(actor, guest.toUpperCase())).resolves.toMatchObject({
      outcome: "invited",
    });
    expect(await firstMessage(guest)).toContain(LINK);
    // Nobody is saved until they sign in.
    expect(await app.rows(`SELECT 1 FROM "user" WHERE email = '${guest}'`)).toEqual([]);
    const { result, sent } = await signInWithCode(guest);
    expect(result.outcome).toBe("signed-in");
    const session = await currentSession(app.dependencies())(sent);
    expect(session).toMatchObject({ status: "second-step-setup" });
    expect(session).not.toHaveProperty("actor");
    expect(await invitations()).toEqual([{ email: guest, status: "accepted" }]);
    expect(await history()).toEqual([
      { action: "admin_invitation.created", actor_role: "admin" },
      { action: "admin_invitation.accepted", actor_role: "admin" },
    ]);
    const held = `SELECT r.role FROM user_role r JOIN "user" u ON u.id = r.user_id WHERE u.email = '${guest}'`;
    expect(await app.rows(held)).toEqual([{ role: "admin" }]);
  });

  it("is sent no code if nobody invited it", async () => {
    const stranger = app.address();
    await askForCode(app.dependencies())(stranger, CLIENT);
    expect(await messages(stranger)).toEqual([]);
  });

  it("is sent no code, and can't sign in, once the invitation was taken back", async () => {
    const { actor } = await anAdmin();
    const guest = app.address();
    const invited = await invite(actor, guest);
    if (invited.outcome !== "invited") throw new Error("not invited");
    const taken = await withdrawInvitation(app.dependencies())(actor, invited.invitation.id);
    expect(taken).toEqual({ outcome: "withdrawn" });
    await askForCode(app.dependencies())(guest, CLIENT);
    // Only the invitation itself was ever queued.
    expect(await messages(guest)).toHaveLength(1);
    const refused = await confirmCode(app.dependencies())(
      { email: guest, code: "123456" },
      {},
      CLIENT,
    );
    expect(refused).toEqual({ outcome: "refused" });
    expect(await invitations()).toEqual([{ email: guest, status: "withdrawn" }]);
  });

  it("is sent no code once the invitation's time has passed, and can be invited again", async () => {
    const { actor } = await anAdmin();
    const guest = app.address();
    await invite(actor, guest);
    await app.rows(`UPDATE admin_invitation SET expires_at = now() - interval '1 minute'`);
    await askForCode(app.dependencies())(guest, CLIENT);
    expect(await messages(guest)).toHaveLength(1);
    await expect(invite(actor, guest)).resolves.toMatchObject({ outcome: "invited" });
    expect(await invitations()).toEqual([
      { email: guest, status: "expired" },
      { email: guest, status: "pending" },
    ]);
  });
});

describe("an invitation that is refused", () => {
  it("is refused for an address invited already, and for an Admin", async () => {
    const { actor, email } = await anAdmin();
    const guest = app.address();
    await invite(actor, guest);
    await expect(invite(actor, guest)).resolves.toEqual({ outcome: "already-invited" });
    await expect(invite(actor, email)).resolves.toEqual({ outcome: "already-admin" });
    await expect(invite(actor, "not an address")).resolves.toEqual({ outcome: "invalid" });
    expect(await invitations()).toEqual([{ email: guest, status: "pending" }]);
  });

  it("is refused for someone who is not an Admin, whatever they were told", async () => {
    const guest = app.address();
    const volunteer: Actor = { userId: "u9", roles: ["volunteer"], emailVerified: true };
    await expect(invite(volunteer, guest)).resolves.toEqual({ outcome: "denied" });
    expect(await invitations()).toEqual([]);
  });

  it("is made for an address the app may not email, and its message is held back", async () => {
    const { actor } = await anAdmin();
    const elsewhere = "someone@elsewhere.test";
    await expect(invite(actor, elsewhere)).resolves.toMatchObject({ outcome: "invited" });
    await vi.waitFor(
      async () => expect(await messages(elsewhere)).toEqual([{ status: "suppressed" }]),
      PATIENCE,
    );
    expect(await invitations()).toEqual([{ email: elsewhere, status: "pending" }]);
  });
});
