// What is emailed as an application moves, with the real database, queue and mail
// catcher (docs/05): saved with the change, sent by the queue, and never able to
// undo it.
import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { mailMatching } from "../../../../tools/mail-catcher";
import type { Services } from "../../src";
import {
  APPLICATION_LINKS,
  addVolunteer,
  applicationAnswers,
  publishedSlug,
  setFee,
} from "./applications-fixture";
import { host, rows, services, useServices, whereRequestsRunJobs } from "./placements-fixture";

useServices();

const links = APPLICATION_LINKS;
const PRIVATE = "Only the Host reads this answer";

// A Volunteer no other test sends to, and a draft of theirs to a live placement.
async function drafted() {
  const slug = await publishedSlug();
  const email = `tk-volunteer-${randomBytes(6).toString("hex")}@example.test`;
  const who = await addVolunteer(email);
  const started = await services.applications.apply.start(who, slug);
  if (started.outcome !== "started") throw new Error(`not started: ${started.outcome}`);
  const { id } = started.application;
  const at = async () => ({
    id,
    recordVersion: (await services.applications.read.mine(who, id))!.application.version,
  });
  await services.applications.apply.save(
    who,
    await at(),
    applicationAnswers({ motivation: PRIVATE }),
  );
  return { who, email, id, at };
}

const saved = () =>
  rows<{ event_type: string; role: string; data: Record<string, string> }>(
    `SELECT event_type, role, data FROM notification
     WHERE event_type LIKE 'application.%' ORDER BY event_type, role`,
  );

const deliveries = () =>
  rows<{ status: string; error: string | null }>(
    "SELECT status, error FROM notification WHERE event_type = 'application.submitted'",
  );

const statusOf = async (id: string) =>
  (await rows<{ status: string }>(`SELECT status FROM application WHERE id = '${id}'`))[0].status;

type Drafted = Awaited<ReturnType<typeof drafted>>;

const submit = async (through: Services, one: Drafted) =>
  through.applications.apply.submit(one.who, await one.at(), links);

describe("what is emailed of an application", () => {
  it("is sent at once, with the reference and the link and none of the answers", async () => {
    const one = await drafted();
    const mail = mailMatching(`to:"${one.email}"`);
    expect(await saved()).toEqual([]);
    try {
      await whereRequestsRunJobs(async (triggered) => {
        await expect(submit(triggered, one)).resolves.toMatchObject({ outcome: "submitted" });
        await vi.waitFor(async () => expect(await mail.caught()).toHaveLength(1), {
          timeout: 20_000,
        });
      });
      const [sent] = await mail.caught();
      expect(sent.Text).toContain("[Reference]: APP-001");
      expect(sent.Text).toContain(links.volunteer);
      expect(sent.Text + sent.HTML).not.toContain(PRIVATE);
    } finally {
      await mail.remove();
    }
    const messages = await saved();
    expect(messages.map(({ role }) => role)).toEqual(["admin", "host_member", "volunteer"]);
    for (const { role, data } of messages) {
      expect(data).toEqual({
        link: links[role as keyof typeof links],
        reference: "APP-001",
      });
    }
  });

  it("is saved with the change or not at all", async () => {
    const one = await drafted();
    // The queue cannot take a job: neither the move nor any message is kept.
    await rows("ALTER TABLE pgboss.job_common RENAME TO job_common_away");
    try {
      await expect(submit(services, one)).rejects.toThrow();
      expect(await statusOf(one.id)).toBe("draft");
      expect(await saved()).toEqual([]);
    } finally {
      await rows("ALTER TABLE pgboss.job_common_away RENAME TO job_common");
    }
  });

  it("does not undo the change when the mail cannot be delivered", async () => {
    const one = await drafted();
    // Nothing listens there: every send fails, and is left to be tried again.
    const deadMailServer = { SMTP_HOST: "127.0.0.1", SMTP_PORT: "1" };
    await whereRequestsRunJobs(async (triggered) => {
      await expect(submit(triggered, one)).resolves.toMatchObject({ outcome: "submitted" });
      await vi.waitFor(
        async () =>
          expect(await deliveries()).toContainEqual({
            status: "queued",
            error: expect.stringContaining("ECONNREFUSED"),
          }),
        { timeout: 20_000 },
      );
    }, deadMailServer);
    expect(await statusOf(one.id)).toBe("submitted");
  });

  it("tells a refusal to the Volunteer and Admin, with what the Host wrote to the Volunteer alone", async () => {
    const one = await drafted();
    await submit(services, one);
    const candidate = await services.applications.read.candidate(host, one.id);
    await services.applications.decide.notSelect(
      host,
      { id: one.id, recordVersion: candidate!.application.version },
      "The place is filled.",
      links,
    );
    const told = (await saved()).filter((row) => row.event_type === "application.not_selected");
    expect(told.map(({ role, data }) => [role, data.message])).toEqual([
      ["admin", undefined],
      ["volunteer", "The place is filled."],
    ]);
  });
});

// Each move after sending, the event it tells of, and whether an offer comes first.
const MOVES: ReadonlyArray<
  [string, string, boolean, (through: Services, one: Drafted) => Promise<{ outcome: string }>]
> = [
  [
    "selecting",
    "application.selected",
    false,
    async ({ applications }, one) =>
      applications.decide.select(host, await one.at(), "[Welcome]", links),
  ],
  [
    "not selecting",
    "application.not_selected",
    false,
    async ({ applications }, one) =>
      applications.decide.notSelect(host, await one.at(), "[Why not]", links),
  ],
  [
    "withdrawing",
    "application.withdrawn",
    false,
    async ({ applications }, one) => applications.respond.withdraw(one.who, await one.at(), links),
  ],
  [
    "declining",
    "application.declined",
    true,
    async ({ applications }, one) => applications.respond.decline(one.who, await one.at(), links),
  ],
  [
    "committing",
    "application.committed",
    true,
    async ({ applications }, one) => {
      const fee = await setFee();
      return applications.commit(one.who, await one.at(), fee, links);
    },
  ],
];

describe("each later move", () => {
  it.each(MOVES)("is told of at once: %s", async (_, event, offered, move) => {
    const one = await drafted();
    // Done where nothing runs the jobs, so that only the move under test can.
    await submit(services, one);
    if (offered) {
      await services.applications.decide.select(host, await one.at(), "", links);
    }
    await whereRequestsRunJobs(async (triggered) => {
      await move(triggered, one);
      await vi.waitFor(
        async () =>
          expect(
            await rows(`SELECT DISTINCT status FROM notification WHERE event_type = '${event}'`),
          ).toEqual([{ status: "sent" }]),
        { timeout: 20_000 },
      );
    });
  });
});
