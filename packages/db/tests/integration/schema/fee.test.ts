// What the database itself refuses of the fee settings (docs/03 §3).
import { CURRENCIES, MAX_DAYS_AFTER_COMMITMENT, MAX_MINOR_UNITS } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { feeSetting } from "../../../src/schema/fee";
import { addSetting } from "./fee-rows";
import { migratedDatabase } from "./migrated";

const database = migratedDatabase();

const add = (changes: Partial<typeof feeSetting.$inferInsert> = {}) =>
  database.write((session) => addSetting(session, changes));
const refused = (changes: Partial<typeof feeSetting.$inferInsert>) =>
  database.refusal((session) => addSetting(session, changes));

describe("a fee setting", () => {
  it.each([1, 10000, MAX_MINOR_UNITS])("holds an amount of %i hundredths", async (amountMinor) => {
    await expect(add({ amountMinor })).resolves.toMatchObject({ amountMinor });
  });

  it.each([0, -1, MAX_MINOR_UNITS + 1])(
    "refuses an amount of %i hundredths",
    async (amountMinor) => {
      await expect(refused({ amountMinor })).resolves.toBe("fee_setting_amount_allowed");
    },
  );

  it.each(CURRENCIES)("holds %s", async (currency) => {
    await expect(add({ currency })).resolves.toMatchObject({ currency });
  });

  it.each(["JPY", "usd", ""])("refuses the currency %j", async (currency) => {
    await expect(refused({ currency })).resolves.toBe("fee_setting_currency_known");
  });

  it.each([0, 30, MAX_DAYS_AFTER_COMMITMENT])("holds %i days", async (daysAfterCommitment) => {
    await expect(add({ daysAfterCommitment })).resolves.toMatchObject({ daysAfterCommitment });
  });

  it.each([-1, MAX_DAYS_AFTER_COMMITMENT + 1])("refuses %i days", async (daysAfterCommitment) => {
    await expect(refused({ daysAfterCommitment })).resolves.toBe("fee_setting_days_allowed");
  });
});

describe("the fee settings", () => {
  it("are never changed", async () => {
    const { id } = await add();
    await expect(
      query(database.url(), `UPDATE fee_setting SET amount_minor = 1 WHERE id = '${id}'`),
    ).rejects.toThrow("rows of fee_setting are never changed or removed");
    await expect(
      query(database.url(), `SELECT amount_minor FROM fee_setting WHERE id = '${id}'`),
    ).resolves.toEqual([{ amount_minor: 10000 }]);
  });

  it("are never removed", async () => {
    const { id } = await add();
    await expect(
      query(database.url(), `DELETE FROM fee_setting WHERE id = '${id}'`),
    ).rejects.toThrow("rows of fee_setting are never changed or removed");
    await expect(query(database.url(), "TRUNCATE fee_setting CASCADE")).rejects.toThrow(
      "rows of fee_setting are never changed or removed",
    );
    await expect(query(database.url(), `SELECT 1 FROM fee_setting`)).resolves.toHaveLength(1);
  });
});
