// Core's use cases for the fee, wired to the app's own database.
import { manageFees, type Transaction } from "@travelkind/core";
import { createAuditLog, createFeeRepository } from "@travelkind/db";

type Dependencies = Readonly<{ transaction: Transaction }>;

export function feeUseCases({ transaction }: Dependencies) {
  return manageFees({ transaction, fees: createFeeRepository(), audit: createAuditLog() });
}
