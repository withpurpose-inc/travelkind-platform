// The Host's own question, from the placement to the application's answer, and
// where a Volunteer stands with a placement (docs/03 §3).
import { describe, expect, it } from "vitest";
import { applicationForm, applicationFormFor, applicationStanding } from "../../src";
import { actor, ADMIN, applications, HOST, idOf, VOLUNTEER } from "./memory";

const answerField = (question: string | undefined) =>
  applicationFormFor(applicationForm(), question)
    .sections.flatMap(({ fields }) => fields)
    .find(({ key }) => key === "placement_answer");

async function asking(question?: string) {
  const app = applications();
  const placementId = await app.publishedPlacement();
  const slug = await app.publishedSlug();
  let revisions = 0;
  // The Host's revision, approved: the same placement, asking what is given.
  const ask = (next: string | undefined) => {
    const placement = app.placementsOf(placementId);
    const live = app.submitted.find(({ id }) => id === placement.publishedSubmissionId)!;
    const answers: Record<string, string> = { ...(live.answers as Record<string, string>) };
    delete answers.applicant_question;
    if (next !== undefined) answers.applicant_question = next;
    const revised = { ...live, id: idOf(900 + ++revisions), answers };
    app.submitted.push(revised);
    app.placementsSaved.set(placementId, { ...placement, publishedSubmissionId: revised.id });
    return revised.id;
  };
  ask(question);
  const sent = (entries: Record<string, string>, shown?: string) => ({
    ...app.sent({ ...app.COMPLETE, ...entries }),
    question: shown,
  });
  const standing = applicationStanding({
    transaction: app.transaction,
    applications: app.repository,
    organisations: app.organisations,
    placements: app.placementRepository,
  });
  // A draft that answers the question the placement asks first.
  const answered = async () => {
    const id = await app.started();
    await app.apply.save(VOLUNTEER, app.shown(id), sent({ placement_answer: "Mine" }, question));
    return id;
  };
  return { app, slug, ask, sent, standing, answered };
}

describe("the form as a placement asks it", () => {
  it("puts the Host's question in place of the field's own words", () => {
    expect(answerField("What would you bring?")?.wording).toMatchObject({
      label: "What would you bring?",
      prompt: undefined,
    });
  });

  it("has no such field where the Host asks nothing", () => {
    expect(answerField(undefined)).toBeUndefined();
    expect(applicationFormFor(applicationForm(), undefined).sections[0].fields).toHaveLength(4);
  });
});

describe("saving an answer to the Host's question", () => {
  it("keeps it, and names the version of the placement it was written against", async () => {
    const { app, ask, sent } = await asking("Why records?");
    const id = await app.started();
    const revised = ask("Why records?");
    const result = await app.apply.save(
      VOLUNTEER,
      app.shown(id),
      sent({ placement_answer: "Mine" }, "Why records?"),
    );
    expect(result).toMatchObject({
      outcome: "saved",
      application: { answers: { placement_answer: "Mine" }, placementSubmissionId: revised },
    });
  });

  it("writes nothing from a page that showed another question", async () => {
    const { app, ask, sent, answered } = await asking("Why records?");
    const id = await answered();
    const before = app.current(id);
    ask("Why training?");
    const result = await app.apply.save(
      VOLUNTEER,
      app.shown(id),
      sent({ placement_answer: "Still mine" }, "Why records?"),
    );
    expect(result).toEqual({ outcome: "question_changed" });
    expect(app.current(id)).toEqual(before);
  });

  it("takes no answer where nothing is asked", async () => {
    const { app, sent } = await asking();
    const id = await app.started();
    await app.apply.save(VOLUNTEER, app.shown(id), sent({ placement_answer: "Unasked" }));
    expect(app.current(id).answers).toEqual(app.COMPLETE);
  });

  it("is refused once the placement is no longer published", async () => {
    const { app, sent } = await asking();
    const id = await app.started();
    await app.review.archive(ADMIN, app.placementShown(await app.publishedPlacement()));
    const result = await app.apply.save(VOLUNTEER, app.shown(id), sent({}));
    expect(result).toEqual({ outcome: "unavailable" });
    expect(app.current(id).answers).toEqual({});
  });
});

describe("sending an answer to the Host's question", () => {
  it("is refused after the question changed, until it is saved against the new one", async () => {
    const { app, ask, sent, answered } = await asking("Why records?");
    const id = await answered();
    ask("Why training?");
    await expect(app.apply.submit(VOLUNTEER, app.shown(id))).resolves.toEqual({
      outcome: "question_changed",
    });
    expect(app.current(id).status).toBe("draft");
    await app.apply.save(
      VOLUNTEER,
      app.shown(id),
      sent({ placement_answer: "Training" }, "Why training?"),
    );
    await expect(app.apply.submit(VOLUNTEER, app.shown(id))).resolves.toMatchObject({
      outcome: "submitted",
      application: { answers: { placement_answer: "Training" } },
    });
  });

  it("goes ahead where there was no answer to the old one", async () => {
    const { app, ask, sent } = await asking("Why records?");
    const id = await app.started();
    await app.apply.save(VOLUNTEER, app.shown(id), sent({}, "Why records?"));
    ask("Why training?");
    await expect(app.apply.submit(VOLUNTEER, app.shown(id))).resolves.toMatchObject({
      outcome: "submitted",
    });
  });

  it("goes ahead when the placement was revised and the question was not", async () => {
    const { app, ask, answered } = await asking("Why records?");
    const id = await answered();
    ask("Why records?");
    await expect(app.apply.submit(VOLUNTEER, app.shown(id))).resolves.toMatchObject({
      outcome: "submitted",
      application: { answers: { placement_answer: "Mine" } },
    });
  });

  it("drops the answer once the Host asks nothing", async () => {
    const { app, ask, answered } = await asking("Why records?");
    const id = await answered();
    ask(undefined);
    await app.apply.submit(VOLUNTEER, app.shown(id));
    expect(app.current(id)).toMatchObject({ status: "submitted", answers: app.COMPLETE });
    expect(app.current(id).answers).not.toHaveProperty("placement_answer");
  });
});

describe("where a Volunteer stands with a placement", () => {
  it("is open with no application, and says what the Host asks", async () => {
    const { slug, standing } = await asking("Why records?");
    await expect(standing(VOLUNTEER, slug)).resolves.toEqual({
      outcome: "open",
      question: "Why records?",
      questionChanged: false,
    });
  });

  it("has their draft, and says when it answers a question since changed", async () => {
    const { slug, ask, standing, answered } = await asking("Why records?");
    const id = await answered();
    await expect(standing(VOLUNTEER, slug)).resolves.toMatchObject({
      application: { id },
      question: "Why records?",
      questionChanged: false,
    });
    ask("Why training?");
    await expect(standing(VOLUNTEER, slug)).resolves.toMatchObject({
      question: "Why training?",
      questionChanged: true,
    });
  });

  it("names, for one sent, the question that was answered", async () => {
    const { app, slug, ask, standing, answered } = await asking("Why records?");
    const id = await answered();
    await app.apply.submit(VOLUNTEER, app.shown(id));
    ask("Why training?");
    await expect(standing(VOLUNTEER, slug)).resolves.toMatchObject({
      application: { id, status: "submitted" },
      question: "Why records?",
      questionChanged: false,
    });
  });

  it("shows nobody another's application", async () => {
    const { slug, standing, answered } = await asking("Why records?");
    await answered();
    const other = await standing(actor("someone", "volunteer"), slug);
    expect(other).toEqual({ outcome: "open", question: "Why records?", questionChanged: false });
  });

  it.each([
    ["nobody signed in", undefined, "denied"],
    ["a Host", HOST, "denied"],
    ["a member of its organisation", actor("host", "host_member", "volunteer"), "own_placement"],
  ] as const)("is closed to %s", async (_, who, outcome) => {
    const { slug, standing } = await asking();
    await expect(standing(who, slug)).resolves.toEqual({ outcome });
  });

  it("is unavailable for an address that names no published placement", async () => {
    const { standing } = await asking();
    await expect(standing(VOLUNTEER, "no-such-placement")).resolves.toEqual({
      outcome: "unavailable",
    });
  });
});

describe("reading one's own application", () => {
  it("gives the question as it was answered, not as it is now asked", async () => {
    const { app, ask, answered } = await asking("Why records?");
    const id = await answered();
    ask("Why training?");
    expect((await app.read.mine(VOLUNTEER, id))?.question).toBe("Why records?");
  });

  it("gives no question where the placement asked none", async () => {
    const { app } = await asking();
    const id = await app.started();
    expect((await app.read.mine(VOLUNTEER, id))?.question).toBeUndefined();
  });
});
