// Core's use cases for the wording of the forms, wired to the app's own database.
import { manageWording, type Transaction } from "@travelkind/core";
import { createAuditLog, createWordingRepository } from "@travelkind/db";

export const wordingUseCases = ({ transaction }: Readonly<{ transaction: Transaction }>) =>
  manageWording({ transaction, wording: createWordingRepository(), audit: createAuditLog() });
