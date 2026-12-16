import type { FeeFinding } from "@travelkind/core";

// The wording of the Admin fee settings page. Bracketed text is a placeholder:
// TravelKind writes the words.
export const feesCopy = {
  admin: {
    title: "Volunteer fee settings",
    link: "Volunteer fee",
    set: {
      title: "[Set the fee]",
      body: "[A fee is payable only after Host selection and the Volunteer's commitment. A Volunteer who has committed keeps the amount and timing quoted to them, whatever is set later.]",
      timing:
        "[0 means straight after commitment. Any other number is that many days after, with no Admin release needed.]",
      amount: "Fee amount",
      currency: "Currency",
      days: "Days after commitment",
      from: "Takes effect on",
      fromHint:
        "[Leave empty to take effect now. A later day takes effect at the start of it, in UTC.]",
      submit: "[Save fee setting]",
      done: (shown: string) => `[Saved. ${shown} is now the fee.]`,
      scheduled: (shown: string, day: string) => `[Saved. ${shown} takes effect on ${day}.]`,
    },
    // Each problem a field can have, in the words that say what to do.
    errors: {
      amount: {
        required: "[Enter the fee amount.]",
        invalid: "[Use numbers, with at most two decimals, such as 100 or 99.50.]",
        out_of_range: "[The fee must be more than 0 and at most 100,000.]",
      },
      currency: {
        required: "[Choose a currency.]",
        invalid: "[Choose one of the currencies offered.]",
      },
      days: {
        required: "[Enter the number of days, or 0.]",
        invalid: "[Use a whole number of days, such as 0 or 14.]",
        out_of_range: "[Use 365 days or fewer.]",
      },
      effectiveFrom: {
        invalid: "[Choose a real day.]",
        past: "[A fee cannot take effect on a day that has gone by.]",
      },
    } satisfies Readonly<
      Record<FeeFinding["key"], Readonly<Partial<Record<FeeFinding["problem"], string>>>>
    >,
    // On the overview, while no fee has taken effect.
    missing: {
      title: "[No Volunteer fee is set]",
      body: "[Volunteers cannot commit to a placement until a fee has been set and has taken effect.]",
      action: "[Set the fee]",
    },
    list: {
      title: "[Fee history]",
      none: "[No fee has been set yet.]",
      amount: "Amount",
      due: "Falls due",
      from: "Takes effect",
      status: "Status",
      current: "[Current]",
      scheduled: "[Scheduled]",
      superseded: "[Replaced]",
      straightAway: "[Straight after commitment]",
      afterDays: (days: number) => `[${days} ${days === 1 ? "day" : "days"} after commitment]`,
    },
  },
} as const;
