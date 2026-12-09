// The in-memory storage behaves as the real ones must, and keeps time as links do.
import { describe, expect, it } from "vitest";
import { createFakeObjectStorage, FAKE_STORAGE_ORIGIN } from "../../src/adapters/storage/fake";
import { BROKEN_STORAGE } from "../contracts/broken/object-storage";
import { describeBroken, describeContract } from "../contracts/contract";
import { fakeSubject } from "../contracts/fake-storage-subject";
import { STORAGE_CASES } from "../contracts/object-storage";

describeContract("the fake storage", STORAGE_CASES, async () => ({
  subject: fakeSubject(createFakeObjectStorage()),
}));

describeBroken("object storage", STORAGE_CASES, BROKEN_STORAGE);

const BODY = Uint8Array.from([1, 2, 3]);
const TYPE = "image/png";

function clocked() {
  let at = new Date("2030-01-01T00:00:00Z");
  const storage = createFakeObjectStorage({ now: () => at });
  return {
    storage,
    pass: (seconds: number) => void (at = new Date(at.getTime() + seconds * 1000)),
  };
}

describe("the fake storage", () => {
  it("takes an upload until its ticket expires, and not after", async () => {
    const { storage, pass } = clocked();
    const early = await storage.presignUpload("early.png", {
      contentType: TYPE,
      size: BODY.byteLength,
      expiresInSeconds: 60,
    });
    const late = await storage.presignUpload("late.png", {
      contentType: TYPE,
      size: BODY.byteLength,
      expiresInSeconds: 60,
    });
    pass(59);
    expect(storage.upload(early, BODY, TYPE)).toBe(true);
    pass(2);
    expect(storage.upload(late, BODY, TYPE)).toBe(false);
    expect(await storage.read("late.png")).toBeUndefined();
  });

  it("takes a ticket once: a second upload under it overwrites nothing", async () => {
    const { storage } = clocked();
    const ticket = await storage.presignUpload("once.png", {
      contentType: TYPE,
      size: BODY.byteLength,
      expiresInSeconds: 60,
    });
    expect(storage.upload(ticket, BODY, TYPE)).toBe(true);
    expect(storage.upload(ticket, Uint8Array.from([9]), TYPE)).toBe(false);
    expect([...(await storage.read("once.png"))!]).toEqual([...BODY]);
  });

  it("takes no upload under a ticket it did not give", async () => {
    const { storage } = clocked();
    const forged = {
      url: `${FAKE_STORAGE_ORIGIN}/upload/x.png?ticket=99`,
      method: "PUT",
      headers: {},
      expiresAt: new Date(9e12),
    } as const;
    expect(storage.upload(forged, BODY, TYPE)).toBe(false);
  });

  it("stops a signed link reading once it expires", async () => {
    const { storage, pass } = clocked();
    await storage.write("seen.png", BODY, TYPE);
    const link = await storage.signedReadUrl("seen.png", 30);
    pass(29);
    expect(storage.fetchSigned(link)).toBeDefined();
    pass(2);
    expect(storage.fetchSigned(link)).toBeUndefined();
    expect(storage.fetchSigned(`${FAKE_STORAGE_ORIGIN}/read/seen.png?link=none`)).toBeUndefined();
  });

  it("keeps what it holds apart from the bytes it was given and gives", async () => {
    const { storage } = clocked();
    const body = Uint8Array.from([1, 2, 3]);
    await storage.write("copy.png", body, TYPE);
    body[0] = 99;
    const read = (await storage.read("copy.png"))!;
    read[1] = 99;
    expect([...(await storage.read("copy.png"))!]).toEqual([1, 2, 3]);
  });

  it("builds public addresses from the base it was given", () => {
    const storage = createFakeObjectStorage({ publicBaseUrl: "https://media.example.test/files" });
    expect(storage.publicUrl("a/b.png")).toBe("https://media.example.test/files/a/b.png");
  });
});
