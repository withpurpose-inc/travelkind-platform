// The fee settings as the database keeps them: which is current at a moment, and
// the order they are listed in (docs/03 §3).
import { describe, expect, it } from "vitest";
import { createFeeRepository } from "../../../src/repositories/fee";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const fees = createFeeRepository();

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date("2030-03-10T00:00:00Z");
const at = (days: number) => new Date(T0.getTime() + days * DAY);

const add = async (effectiveFrom: Date, amountMinor = 10000) => {
  const { id: createdBy } = await database.addUser(`admin-${Math.random()}@example.test`);
  return database.run((context) =>
    fees.add(context, {
      amountMinor,
      currency: "EUR",
      daysAfterCommitment: 7,
      effectiveFrom,
      createdBy,
    }),
  );
};
const current = (when: Date) => database.run((context) => fees.current(context, when));
const list = () => database.run((context) => fees.list(context));

describe("adding a fee setting", () => {
  it("gives it back as it was saved", async () => {
    const made = await add(at(0), 12345);
    expect(made).toMatchObject({
      amountMinor: 12345,
      currency: "EUR",
      daysAfterCommitment: 7,
      effectiveFrom: at(0),
    });
    expect(made.createdAt).toBeInstanceOf(Date);
    await expect(list()).resolves.toEqual([made]);
  });
});

describe("the current fee setting", () => {
  it("is none before any has taken effect, and none when there are none", async () => {
    await expect(current(at(0))).resolves.toBeUndefined();
    await add(at(5));
    await expect(current(at(4))).resolves.toBeUndefined();
  });

  it("is the latest to have taken effect, never one that is still to come", async () => {
    const early = await add(at(-10), 1000);
    const latest = await add(at(-1), 2000);
    const later = await add(at(5), 3000);
    await expect(current(at(0))).resolves.toMatchObject({ id: latest.id });
    await expect(current(at(5))).resolves.toMatchObject({ id: later.id });
    await expect(current(at(-5))).resolves.toMatchObject({ id: early.id });
  });

  it("takes effect at the very moment, not after it", async () => {
    const made = await add(at(0));
    await expect(current(new Date(at(0).getTime() - 1))).resolves.toBeUndefined();
    await expect(current(at(0))).resolves.toMatchObject({ id: made.id });
  });

  it("is the one added last, of two that take effect together", async () => {
    await add(at(-1), 1000);
    const second = await add(at(-1), 2000);
    await expect(current(at(0))).resolves.toMatchObject({ id: second.id });
  });

  it("is not changed by a setting added later for a day gone by being older than it", async () => {
    const newer = await add(at(-1), 1000);
    await add(at(-20), 2000);
    await expect(current(at(0))).resolves.toMatchObject({ id: newer.id });
  });
});

describe("listing the fee settings", () => {
  it("puts the latest to take effect first, those still to come above the rest", async () => {
    const a = await add(at(-10));
    const b = await add(at(5));
    const c = await add(at(-1));
    expect((await list()).map(({ id }) => id)).toEqual([b.id, c.id, a.id]);
  });

  it("is empty when none has been set", async () => {
    await expect(list()).resolves.toEqual([]);
  });
});
