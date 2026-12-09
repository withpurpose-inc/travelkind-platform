// What every placement says about applying and fees. TravelKind edits it: this
// is what a database starts with, as a marked placeholder.
import type { ContentRepository } from "../content";
import type { Transaction } from "../ports";

export const VOLUNTEER_FEE_BLOCK = {
  key: "placement.volunteer_fee",
  body: "[Volunteer fee note — TravelKind to supply: that applying is free, when the fee is payable, what it covers, and that local costs are separate]",
} as const;

type Dependencies = Readonly<{
  transaction: Transaction;
  content: Pick<ContentRepository, "find">;
}>;

// Anyone may read it: it is part of a public page.
export const volunteerFeeNote =
  ({ transaction, content }: Dependencies) =>
  () =>
    transaction.run(async (context) => {
      const block = await content.find(context, VOLUNTEER_FEE_BLOCK.key);
      return block?.body ?? VOLUNTEER_FEE_BLOCK.body;
    });
