// Setting the fee, and reading what was set (docs/03 §3). Nothing here knows how
// a fee is paid: that is payment's.
import type { AuditLog } from "../audit";
import type { Actor, Role } from "../identity";
import type { Transaction } from "../ports";
import { isCurrency, minorUnitsOf, type Currency } from "./money";
import type { FeeSetting, FeeStanding } from "./model";
import { mayManageFees } from "./policy";
import type { FeeRepository } from "./repository";

export const MAX_DAYS_AFTER_COMMITMENT = 365;

type Dependencies = Readonly<{
  transaction: Transaction;
  fees: FeeRepository;
  audit: AuditLog<Role>;
  // Left out, the time it is.
  now?: () => Date;
}>;

// What was typed in the form, as it was typed.
export type FeeEntry = Readonly<{
  amount: string;
  currency: string;
  days: string;
  // A day as YYYY-MM-DD, or blank for from now.
  effectiveFrom: string;
}>;

export type FeeFinding = Readonly<{
  key: keyof FeeEntry;
  problem: "required" | "invalid" | "out_of_range" | "past";
}>;

export type FeeSet =
  // `scheduled`: it takes effect on a later day, and is not yet the fee asked.
  | Readonly<{ outcome: "set"; setting: FeeSetting; scheduled: boolean }>
  | Readonly<{ outcome: "refused"; findings: ReadonlyArray<FeeFinding> }>
  | Readonly<{ outcome: "denied" }>;

export type FeeRow = Readonly<{ setting: FeeSetting; standing: FeeStanding }>;

export type FeeList =
  Readonly<{ outcome: "listed"; rows: ReadonlyArray<FeeRow> }> | Readonly<{ outcome: "denied" }>;

export type CurrentFee =
  Readonly<{ outcome: "current"; setting: FeeSetting }> | Readonly<{ outcome: "none" | "denied" }>;

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
// Typed as an amount is typed, but more than a fee may be.
const WELL_FORMED_AMOUNT = /^\d+(\.\d{1,2})?$/;
const WHOLE_NUMBER = /^\d{1,4}$/;

// The start of a day, in UTC, as the form's date names it: nothing when it is no
// real day.
function startOfDay(typed: string): Date | undefined {
  const found = DAY.exec(typed);
  if (!found) return undefined;
  const [year, month, day] = [Number(found[1]), Number(found[2]), Number(found[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : undefined;
}

type Read =
  | Readonly<{ ok: true; amountMinor: number; currency: Currency; days: number; from: Date }>
  | Readonly<{ ok: false; findings: ReadonlyArray<FeeFinding> }>;

function readEntry(entry: FeeEntry, now: Date): Read {
  const findings: FeeFinding[] = [];
  const amount = entry.amount.trim();
  const amountMinor = minorUnitsOf(amount);
  if (amount === "") findings.push({ key: "amount", problem: "required" });
  else if (amountMinor === undefined) {
    // A number that is not a fee, or not a number at all.
    findings.push({
      key: "amount",
      problem: WELL_FORMED_AMOUNT.test(amount) ? "out_of_range" : "invalid",
    });
  } else if (amountMinor === 0) findings.push({ key: "amount", problem: "out_of_range" });

  const typedCurrency = entry.currency.trim();
  const currency = isCurrency(typedCurrency) ? typedCurrency : undefined;
  if (!currency) {
    findings.push({ key: "currency", problem: typedCurrency === "" ? "required" : "invalid" });
  }

  const typedDays = entry.days.trim();
  const days = WHOLE_NUMBER.test(typedDays) ? Number(typedDays) : undefined;
  if (typedDays === "") findings.push({ key: "days", problem: "required" });
  else if (days === undefined) findings.push({ key: "days", problem: "invalid" });
  else if (days > MAX_DAYS_AFTER_COMMITMENT)
    findings.push({ key: "days", problem: "out_of_range" });

  // Today is from now; a day gone by would change what was asked of those who
  // committed under it, so it is not allowed.
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let from = now;
  const typedFrom = entry.effectiveFrom.trim();
  if (typedFrom !== "") {
    const day = startOfDay(typedFrom);
    if (!day) findings.push({ key: "effectiveFrom", problem: "invalid" });
    else if (day > today) from = day;
    else if (day < today) findings.push({ key: "effectiveFrom", problem: "past" });
  }
  if (findings.length > 0 || amountMinor === undefined || !currency || days === undefined) {
    return { ok: false, findings };
  }
  return { ok: true, amountMinor, currency, days, from };
}

export function manageFees({ transaction, fees, audit, now = () => new Date() }: Dependencies) {
  const by = (actor: Actor) => ({ actorRole: "admin", actorUserId: actor.userId }) as const;
  const allowed = (actor: Actor | undefined): actor is Actor =>
    actor !== undefined && mayManageFees(actor, undefined);
  return {
    async set(actor: Actor | undefined, entry: FeeEntry): Promise<FeeSet> {
      if (!allowed(actor)) return { outcome: "denied" };
      const at = now();
      const read = readEntry(entry, at);
      if (!read.ok) return { outcome: "refused", findings: read.findings };
      return transaction.run<FeeSet>(async (context) => {
        const setting = await fees.add(context, {
          amountMinor: read.amountMinor,
          currency: read.currency,
          daysAfterCommitment: read.days,
          effectiveFrom: read.from,
          createdBy: actor.userId,
        });
        await audit.record(context, {
          ...by(actor),
          action: "fee.setting_created",
          entityType: "fee_setting",
          entityId: setting.id,
          after: {
            amountMinor: setting.amountMinor,
            currency: setting.currency,
            daysAfterCommitment: setting.daysAfterCommitment,
            effectiveFrom: setting.effectiveFrom.toISOString(),
          },
        });
        return { outcome: "set", setting, scheduled: setting.effectiveFrom > at };
      });
    },
    async current(actor: Actor | undefined): Promise<CurrentFee> {
      if (!allowed(actor)) return { outcome: "denied" };
      const setting = await transaction.run((context) => fees.current(context, now()));
      return setting ? { outcome: "current", setting } : { outcome: "none" };
    },
    async list(actor: Actor | undefined): Promise<FeeList> {
      if (!allowed(actor)) return { outcome: "denied" };
      const at = now();
      const { settings, current } = await transaction.run(async (context) => ({
        settings: await fees.list(context),
        current: await fees.current(context, at),
      }));
      const standing = ({ id, effectiveFrom }: FeeSetting): FeeStanding =>
        id === current?.id ? "current" : effectiveFrom > at ? "scheduled" : "superseded";
      return {
        outcome: "listed",
        rows: settings.map((setting) => ({ setting, standing: standing(setting) })),
      };
    },
  };
}
