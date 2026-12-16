// What the database itself refuses of the quotes made when Volunteers commit
// (docs/03 §3).
import { CURRENCIES, MAX_MINOR_UNITS } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { feeQuote } from "../../../src/schema/fee";
import { addQuote } from "./fee-rows";
import { migratedDatabase } from "./migrated";

const database = migratedDatabase();

const add = (changes: Partial<typeof feeQuote.$inferInsert> = {}) =>
  database.write((session) => addQuote(session, changes));
const refused = (changes: Partial<typeof feeQuote.$inferInsert>) =>
  database.refusal((session) => addQuote(session, changes));

describe("a fee quote", () => {
  it("is kept as it was made, with what it is due and from which setting", async () => {
    const made = await add({ amountMinor: 12345, currency: "EUR" });
    expect(made).toMatchObject({
      amountMinor: 12345,
      currency: "EUR",
      dueAt: new Date("2030-02-01T00:00:00Z"),
    });
    expect(made.feeSettingId).toBeTruthy();
  });

  it.each([0, -1, MAX_MINOR_UNITS + 1])(
    "refuses an amount of %i hundredths",
    async (amountMinor) => {
      await expect(refused({ amountMinor })).resolves.toBe("fee_quote_amount_allowed");
    },
  );

  it.each(["JPY", "usd", ""])("refuses the currency %j", async (currency) => {
    await expect(refused({ currency })).resolves.toBe("fee_quote_currency_known");
  });

  it.each(CURRENCIES)("holds %s", async (currency) => {
    await expect(add({ currency })).resolves.toMatchObject({ currency });
  });

  it("is one for each application", async () => {
    const first = await add();
    await expect(refused({ applicationId: first.applicationId })).resolves.toBe(
      "fee_quote_once_per_application",
    );
  });

  it("names an application and a setting that exist", async () => {
    const none = "00000000-0000-4000-8000-000000000001";
    await expect(refused({ applicationId: none })).resolves.toBe(
      "fee_quote_application_id_application_id_fk",
    );
    await expect(refused({ feeSettingId: none })).resolves.toBe(
      "fee_quote_fee_setting_id_fee_setting_id_fk",
    );
  });
});

describe("the fee quotes", () => {
  it("are never changed", async () => {
    const { id } = await add();
    await expect(
      query(database.url(), `UPDATE fee_quote SET amount_minor = 1 WHERE id = '${id}'`),
    ).rejects.toThrow("rows of fee_quote are never changed or removed");
    await expect(
      query(database.url(), `SELECT amount_minor FROM fee_quote WHERE id = '${id}'`),
    ).resolves.toEqual([{ amount_minor: 10000 }]);
  });

  it("are never removed", async () => {
    const { id } = await add();
    for (const statement of [`DELETE FROM fee_quote WHERE id = '${id}'`, "TRUNCATE fee_quote"]) {
      await expect(query(database.url(), statement)).rejects.toThrow(
        "rows of fee_quote are never changed or removed",
      );
    }
    await expect(query(database.url(), "SELECT 1 FROM fee_quote")).resolves.toHaveLength(1);
  });

  it("keep the application they were made for, which is then not removed", async () => {
    const { applicationId } = await add();
    await expect(
      query(database.url(), `DELETE FROM application WHERE id = '${applicationId}'`),
    ).rejects.toThrow();
  });
});
