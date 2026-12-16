// Core's use cases for the lists of terms, wired to the app's own database.
import { manageTaxonomy, type Transaction } from "@travelkind/core";
import { createAuditLog, createTermRepository } from "@travelkind/db";

export const taxonomyUseCases = ({ transaction }: Readonly<{ transaction: Transaction }>) =>
  manageTaxonomy({ transaction, terms: createTermRepository(), audit: createAuditLog() });
