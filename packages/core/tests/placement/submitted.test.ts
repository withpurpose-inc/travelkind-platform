// Who is told of a submission, and when (docs/05, `placement.submitted`).
import { describe, expect, it, vi } from "vitest";
import { tellSubmitted, type TransactionContext, type User } from "../../src";
import { notingJobQueue } from "../ports/noting-job-queue";
import { HOST, placements } from "./memory";

const LINKS = { host_member: "https://app.test/host", admin: "https://app.test/admin" };

const person = (id: string): User => ({
  id,
  version: 1,
  email: `${id}@example.test`,
  createdAt: new Date(0),
});

function telling(admins: User[], host?: User) {
  const add = vi.fn(async () => "n1" as string | undefined);
  const { jobs, enqueue } = notingJobQueue();
  const users = { find: async () => host, holding: vi.fn(async () => admins) };
  const tell = tellSubmitted({ users, notifications: { add }, jobs });
  const run = () =>
    tell({} as TransactionContext, { submissionId: "s1", userId: "h1", links: LINKS });
  return { run, add, enqueue, users };
}

describe("telling of a submission", () => {
  it("informs the Host and asks every Admin to act, each with their own link", async () => {
    const { run, add, enqueue, users } = telling([person("a1"), person("a2")], person("h1"));
    await run();
    expect(users.holding).toHaveBeenCalledWith(expect.anything(), "admin");
    expect((add.mock.calls as unknown as [unknown, unknown][]).map(([, draft]) => draft)).toEqual(
      (
        [
          ["host_member", "h1", "information", LINKS.host_member],
          ["admin", "a1", "action", LINKS.admin],
          ["admin", "a2", "action", LINKS.admin],
        ] as const
      ).map(([role, id, purpose, link]) => ({
        eventType: "placement.submitted",
        templateKey: "placement.submitted",
        dedupeKey: `placement.submitted:s1:${role}:${id}`,
        role,
        purpose,
        recipientEmail: `${id}@example.test`,
        recipientUserId: id,
        data: { link },
      })),
    );
    expect(enqueue).toHaveBeenCalledTimes(3);
  });

  it("still tells the Admins when the Host is gone", async () => {
    const { run, add } = telling([person("a1")]);
    await run();
    expect(add).toHaveBeenCalledTimes(1);
  });
});

describe("a submission", () => {
  it("is told of as it is saved", async () => {
    const app = placements();
    const id = await app.drafted();
    await app.develop.submit(HOST, app.shown(id), LINKS);
    expect(app.onSubmitted).toHaveBeenCalledWith(expect.anything(), {
      submissionId: app.submitted[0].id,
      userId: HOST.userId,
      links: LINKS,
    });
  });

  it.each([
    ["it is incomplete", ""],
    ["no address to lead to is given", "A title"],
  ])("tells nobody when %s", async (_, title) => {
    const app = placements();
    const id = await app.drafted(title);
    await app.develop.submit(HOST, app.shown(id), title ? undefined : LINKS);
    expect(app.onSubmitted).not.toHaveBeenCalled();
  });
});
