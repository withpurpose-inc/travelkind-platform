// Core's forms as people are shown them, wired to the app's own database.
import { shownForms, type Transaction } from "@travelkind/core";
import { createTermRepository, createWordingRepository } from "@travelkind/db";

export const formUseCases = ({ transaction }: Readonly<{ transaction: Transaction }>) =>
  shownForms({
    transaction,
    wording: createWordingRepository(),
    terms: createTermRepository(),
  });
