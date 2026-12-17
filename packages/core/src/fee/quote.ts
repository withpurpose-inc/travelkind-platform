// What a Volunteer is asked to pay, as of when they commit (docs/03 §3). These
// run inside the transaction of whoever asks, so that the quote and the
// commitment are made together or not at all.
import { StaleWriteError, type TransactionContext } from "../ports";
import type { FeeQuote, FeeSetting } from "./model";
import type { FeeRepository } from "./repository";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// When a fee falls due: the days given after the moment of commitment.
export const dueAtFor = (committedAt: Date, daysAfterCommitment: number): Date =>
  new Date(committedAt.getTime() + daysAfterCommitment * MS_PER_DAY);

// What a Volunteer is shown before they commit: the fee that would be asked.
export type FeeOffer = Readonly<
  Pick<FeeSetting, "amountMinor" | "currency" | "daysAfterCommitment"> & { feeSettingId: string }
>;

export const offerOf = (setting: FeeSetting): FeeOffer => ({
  feeSettingId: setting.id,
  amountMinor: setting.amountMinor,
  currency: setting.currency,
  daysAfterCommitment: setting.daysAfterCommitment,
});

export type Issued =
  | Readonly<{ outcome: "issued"; quote: FeeQuote }>
  // No fee has taken effect: there is nothing to quote.
  | Readonly<{ outcome: "none_set" }>
  // The fee is no longer the one the Volunteer was shown, which is given now.
  | Readonly<{ outcome: "changed"; offer: FeeOffer }>;

export function feeQuotes({ fees }: Readonly<{ fees: FeeRepository }>) {
  return {
    // What would be quoted to one who committed at that moment.
    async offered(context: TransactionContext, at: Date): Promise<FeeOffer | undefined> {
      const current = await fees.current(context, at);
      return current && offerOf(current);
    },
    // What an application was quoted, if it has been.
    quoted: (context: TransactionContext, applicationId: string) =>
      fees.quoteOf(context, applicationId),
    // Quotes the fee that was shown, if it is still the one asked.
    async issue(
      context: TransactionContext,
      {
        applicationId,
        shownFeeSettingId,
        at,
      }: Readonly<{
        applicationId: string;
        shownFeeSettingId: string;
        at: Date;
      }>,
    ): Promise<Issued> {
      const current = await fees.current(context, at);
      if (!current) return { outcome: "none_set" };
      if (current.id !== shownFeeSettingId) return { outcome: "changed", offer: offerOf(current) };
      const quote = await fees.addQuote(context, {
        applicationId,
        feeSettingId: current.id,
        amountMinor: current.amountMinor,
        currency: current.currency,
        dueAt: dueAtFor(at, current.daysAfterCommitment),
      });
      // Another commitment of the same application made its quote first.
      if (!quote) throw new StaleWriteError();
      return { outcome: "issued", quote };
    },
  };
}

export type FeeQuotes = ReturnType<typeof feeQuotes>;
