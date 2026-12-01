// Asking for a code, to register or to sign in (docs/02, ADR-03).
import { describe, expect, it } from "vitest";
import { askForCode, register, SIGN_IN_CODE, SIGN_IN_RATE_LIMITS } from "../../src";
import { CLIENT, CODE, inMemory, NOW, type Memory } from "./memory";

const EMAIL = "person@example.test";
const VALID_UNTIL = new Date(NOW.getTime() + SIGN_IN_CODE.validSeconds * 1000).toISOString();

const queued = ({ messages, jobs }: Memory) => ({
  messages: messages.map(({ role, recipientEmail, recipientUserId }) => ({
    role,
    recipientEmail,
    recipientUserId,
  })),
  jobs: jobs.enqueue.mock.calls.map((call) => call.slice(1)),
});

const nothingDone = (memory: Memory) => {
  expect(memory.auth.addAccount).not.toHaveBeenCalled();
  expect(memory.auth.newCode).not.toHaveBeenCalled();
  expect(queued(memory)).toEqual({ messages: [], jobs: [] });
  expect(memory.onMessageQueued).not.toHaveBeenCalled();
};

const BAD_ADDRESSES = [
  "",
  "person",
  "person@",
  "one@example.test, two@example.test",
  "pérson@example.test",
  // A letter that lower-cases into plain "k".
  "\u212Aim@example.test",
  `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(60)}.test`,
];

describe("registering", () => {
  const form = { email: EMAIL, role: "host_member" };

  it("makes the account and queues its code, with the role chosen", async () => {
    const memory = inMemory();
    await expect(register(memory)(form, CLIENT)).resolves.toEqual({ outcome: "sent" });
    expect(memory.auth.addAccount).toHaveBeenCalledWith(EMAIL);
    expect(queued(memory)).toEqual({
      messages: [{ role: "host_member", recipientEmail: EMAIL, recipientUserId: undefined }],
      jobs: [
        ["email.auth", { notificationId: "n1", secret: { code: CODE }, validUntil: VALID_UNTIL }],
      ],
    });
    expect(memory.onMessageQueued).toHaveBeenCalledOnce();
  });

  it("says a message is queued only once it is saved", async () => {
    const memory = inMemory();
    memory.jobs.enqueue.mockRejectedValueOnce(new Error("no queue"));
    await expect(register(memory)(form, CLIENT)).rejects.toThrow("no queue");
    expect(memory.onMessageQueued).not.toHaveBeenCalled();
  });

  it("saves nobody and no role: both wait for the code", async () => {
    const memory = inMemory();
    await register(memory)(form, CLIENT);
    expect(memory.saved.size).toBe(0);
    expect(memory.events).toEqual([]);
  });

  it("answers someone known in the same way, and names them on the message", async () => {
    const memory = inMemory({ email: EMAIL, roles: ["volunteer"] });
    await expect(register(memory)(form, CLIENT)).resolves.toEqual({ outcome: "sent" });
    expect(queued(memory).messages).toEqual([
      { role: "host_member", recipientEmail: EMAIL, recipientUserId: "u1" },
    ]);
    expect(memory.roles.get("u1")).toEqual(["volunteer"]);
  });

  it("takes an address in any capitals, with space around it", async () => {
    const memory = inMemory();
    await register(memory)({ ...form, email: "  Person@Example.TEST " }, CLIENT);
    expect(memory.auth.addAccount).toHaveBeenCalledWith(EMAIL);
  });

  it.each(BAD_ADDRESSES)("refuses what is no address to send to: %j", async (email) => {
    const memory = inMemory();
    await expect(register(memory)({ ...form, email }, CLIENT)).resolves.toEqual({
      outcome: "invalid",
      field: "email",
    });
    nothingDone(memory);
    expect(memory.counted).toEqual([]);
  });

  it.each(["admin", "", "owner", "Volunteer"])("refuses the role %j", async (role) => {
    const memory = inMemory();
    await expect(register(memory)({ ...form, role }, CLIENT)).resolves.toEqual({
      outcome: "invalid",
      field: "role",
    });
    nothingDone(memory);
  });
});

describe("asking for a code to sign in with", () => {
  it("queues one for someone known in a role, under the first they hold", async () => {
    const memory = inMemory({ email: EMAIL, roles: ["host_member", "admin"] });
    await expect(askForCode(memory)(" PERSON@example.test", CLIENT)).resolves.toEqual({
      outcome: "sent",
    });
    expect(queued(memory).messages).toEqual([
      { role: "host_member", recipientEmail: EMAIL, recipientUserId: "u1" },
    ]);
    expect(memory.onMessageQueued).toHaveBeenCalledOnce();
  });

  it("makes the provider's account for someone saved without one", async () => {
    const memory = inMemory({ email: EMAIL, roles: ["admin"], verified: false });
    await askForCode(memory)(EMAIL, CLIENT);
    expect([...memory.accounts.keys()]).toEqual([EMAIL]);
    expect(queued(memory).jobs).toHaveLength(1);
  });

  it.each([
    ["an address nobody has", []],
    ["someone with no role", [{ email: EMAIL }]],
  ])("answers the same for %s, and makes and sends nothing", async (_, people) => {
    const memory = inMemory(...people);
    // The provider may well hold an account that was never confirmed.
    memory.accounts.set(EMAIL, "subject-1");
    await expect(askForCode(memory)(EMAIL, CLIENT)).resolves.toEqual({ outcome: "sent" });
    nothingDone(memory);
  });

  it("queues nothing when the provider makes no code", async () => {
    const memory = inMemory({ email: EMAIL, roles: ["volunteer"] });
    memory.auth.newCode.mockResolvedValueOnce(undefined);
    await expect(askForCode(memory)(EMAIL, CLIENT)).resolves.toEqual({ outcome: "sent" });
    expect(queued(memory)).toEqual({ messages: [], jobs: [] });
    expect(memory.onMessageQueued).not.toHaveBeenCalled();
  });

  it.each(BAD_ADDRESSES)("refuses what is no address: %j", async (email) => {
    const memory = inMemory();
    await expect(askForCode(memory)(email, CLIENT)).resolves.toEqual({
      outcome: "invalid",
      field: "email",
    });
    nothingDone(memory);
  });
});

describe.each([
  [
    "registering",
    (memory: Memory) => register(memory)({ email: EMAIL, role: "volunteer" }, CLIENT),
  ],
  ["asking for a code", (memory: Memory) => askForCode(memory)(EMAIL, CLIENT)],
])("a limit on %s", (_, attempt) => {
  it("counts the client, the person from it, and the person from anywhere", async () => {
    const memory = inMemory();
    await attempt(memory);
    const { client, fromClient, anywhere } = SIGN_IN_RATE_LIMITS.codeRequest;
    expect(memory.counted.map(({ limit }) => limit)).toEqual([client, fromClient, anywhere]);
  });

  it.each(["client", "from-client", "anywhere"])(
    "stops everything when the %s count is full",
    async (kind) => {
      const memory = inMemory({ email: EMAIL, roles: ["volunteer"] });
      memory.refusing.push((key) => key.includes(`"${kind}"`));
      await expect(attempt(memory)).resolves.toEqual({ outcome: "limited" });
      nothingDone(memory);
    },
  );
});
