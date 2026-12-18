// Who hears of each thing that happens to an application, where each message
// leads and what it says (docs/05).
import { describe, expect, it } from "vitest";
import { applicationReference } from "../../src";
import { setting } from "../fee/memory";
import { ADMIN, applications, HOST, idOf, VOLUNTEER } from "./memory";
import { addressOf, ADMINS, LINKS, told } from "./told";

type App = ReturnType<typeof applications>;

// Each message of an event as who it went to, what was asked of them and where
// it leads.
const sentOf = (app: App, event: string) =>
  app.messagesOf(event).map(({ role, purpose, recipientEmail, data }) => ({
    role,
    purpose,
    to: recipientEmail,
    link: data.link,
  }));

const message = (role: keyof typeof LINKS, userId: string, purpose = "information") => ({
  role,
  purpose,
  to: addressOf(userId),
  link: LINKS[role],
});

const toVolunteer = (purpose?: string) => message("volunteer", VOLUNTEER.userId, purpose);
const toHost = (purpose?: string) => message("host_member", HOST.userId, purpose);
const toAdmins = ADMINS.map((id) => message("admin", id));

const referenceFor = (app: App, id: string) => applicationReference(app.current(id).number);

const commit = async (app: App) => {
  const id = await app.selectedOne();
  await app.commit.commit(VOLUNTEER, app.shown(id), app.feeSettingShown());
  return id;
};

describe("an application that is sent", () => {
  it("tells the Volunteer, the Host who is to decide, and every Admin", async () => {
    const app = applications();
    const id = await app.submittedOne();
    expect(sentOf(app, "application.submitted")).toEqual([
      toVolunteer(),
      toHost("action"),
      ...toAdmins,
    ]);
    // Nothing that was answered goes by email.
    expect(app.messages.map(({ data }) => data)).toEqual(
      app.messages.map(({ role }) => ({ link: LINKS[role], reference: referenceFor(app, id) })),
    );
    expect(app.queued).toHaveBeenCalledTimes(app.messages.length);
  });

  it("is told once for each recipient", async () => {
    const app = applications();
    await app.submittedOne();
    const keys = app.messages.map(({ dedupeKey }) => dedupeKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(app.messages.map(({ recipientUserId }) => recipientUserId)).toEqual([
      VOLUNTEER.userId,
      HOST.userId,
      ...ADMINS,
    ]);
  });

  it("tells nothing of a draft, or of one that was not sent", async () => {
    const app = applications();
    const id = await app.drafted({ name: "Vee" });
    await app.apply.submit(VOLUNTEER, app.shown(id));
    await app.apply.save(VOLUNTEER, app.shown(id), app.sent(app.COMPLETE));
    await app.apply.submit(VOLUNTEER, { id, recordVersion: 1 });
    await app.apply.discard(VOLUNTEER, app.shown(id));
    expect(app.messages).toEqual([]);
  });
});

describe("a Host's decision", () => {
  it("tells a selected Volunteer to act, and Admin, without what the Host wrote", async () => {
    const app = applications();
    await app.selectedOne();
    expect(sentOf(app, "application.selected")).toEqual([toVolunteer("action"), ...toAdmins]);
    for (const { data } of app.messagesOf("application.selected")) {
      expect(data).not.toHaveProperty("message");
    }
  });

  it("tells one not selected why, in the Host's words, and only them", async () => {
    const app = applications();
    const id = await app.submittedOne();
    await app.decide.notSelect(HOST, app.shown(id), "  We have filled the place.  ");
    expect(sentOf(app, "application.not_selected")).toEqual([toVolunteer(), ...toAdmins]);
    expect(app.messagesOf("application.not_selected")[0].data).toEqual({
      link: LINKS.volunteer,
      reference: referenceFor(app, id),
      message: "We have filled the place.",
    });
    for (const { data } of app.messagesOf("application.not_selected").slice(1)) {
      expect(data).toEqual({ link: LINKS.admin, reference: referenceFor(app, id) });
    }
  });

  it("tells nothing of a decision that was refused", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const before = app.messages.length;
    await app.decide.notSelect(HOST, app.shown(id), " ");
    await app.decide.select(HOST, { id, recordVersion: 1 }, "");
    await app.decide.select(VOLUNTEER, app.shown(id), "");
    expect(app.messages).toHaveLength(before);
  });
});

describe("what a Volunteer does with an offer", () => {
  it("tells of a commitment whose fee is due at once, asking the Volunteer to act", async () => {
    const app = applications({ settings: [setting({ daysAfterCommitment: 0 })] });
    await commit(app);
    expect(sentOf(app, "application.committed")).toEqual([
      toVolunteer("action"),
      toHost(),
      ...toAdmins,
    ]);
  });

  it("asks nothing of the Volunteer while the fee is not yet due", async () => {
    const app = applications({ settings: [setting({ daysAfterCommitment: 14 })] });
    await commit(app);
    expect(sentOf(app, "application.committed")).toEqual([toHost(), ...toAdmins]);
  });

  it("tells the Host and Admin that a place was declined", async () => {
    const app = applications();
    const id = await app.selectedOne();
    await app.respond.decline(VOLUNTEER, app.shown(id));
    expect(sentOf(app, "application.declined")).toEqual([toHost(), ...toAdmins]);
  });

  it("tells the Host and Admin of a withdrawal, though the placement is taken down", async () => {
    const app = applications();
    const id = await app.submittedOne();
    await app.review.archive(ADMIN, app.placementShown(await app.publishedPlacement()));
    await app.respond.withdraw(VOLUNTEER, app.shown(id));
    expect(sentOf(app, "application.withdrawn")).toEqual([toHost(), ...toAdmins]);
  });

  it("tells nothing of an answer that was refused", async () => {
    const app = applications();
    const id = await app.drafted();
    await app.respond.withdraw(VOLUNTEER, app.shown(id));
    await app.respond.decline(VOLUNTEER, app.shown(id));
    expect(app.messages).toEqual([]);
  });
});

describe("someone whose account is gone", () => {
  it("is passed over, and the others are still told", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const rest = told(app.placementRepository, app.organisations, new Set([HOST.userId]));
    await app.transaction.run((context) =>
      rest.tell(context, {
        event: "application.submitted",
        application: app.current(id),
        links: LINKS,
      }),
    );
    expect(rest.messages.map(({ role }) => role)).toEqual(["volunteer", "admin", "admin"]);
  });

  it("is so too where the placement cannot be found", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const rest = told({ find: async () => undefined }, app.organisations);
    await app.transaction.run((context) =>
      rest.tell(context, {
        event: "application.withdrawn",
        application: app.current(id),
        links: LINKS,
      }),
    );
    expect(rest.messages.map(({ role }) => role)).toEqual(["admin", "admin"]);
  });
});

describe("the Host's members", () => {
  // The organisation of the placement, with these as its members.
  const withMembers = (app: App, memberIds: string[]) => {
    const [id, ours] = [...app.organisationsSaved.entries()][0];
    app.organisationsSaved.set(id, { ...ours, memberIds });
  };
  const NEWCOMER = idOf(991);

  it("are each told, not only whoever sent the placement", async () => {
    const app = applications();
    await app.publishedPlacement();
    withMembers(app, [HOST.userId, NEWCOMER]);
    await app.submittedOne();
    expect(sentOf(app, "application.submitted")).toEqual([
      toVolunteer(),
      toHost("action"),
      message("host_member", NEWCOMER, "action"),
      ...toAdmins,
    ]);
  });

  it("are told in place of one who sent the placement and has left", async () => {
    const app = applications();
    await app.publishedPlacement();
    withMembers(app, [NEWCOMER]);
    await app.submittedOne();
    expect(sentOf(app, "application.submitted")).toEqual([
      toVolunteer(),
      message("host_member", NEWCOMER, "action"),
      ...toAdmins,
    ]);
  });
});
