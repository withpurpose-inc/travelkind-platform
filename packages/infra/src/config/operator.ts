// Core's commands for whoever runs the deployment, wired to the app's own
// database and auth provider.
import {
  makeFirstAdmin,
  resetSecondStep,
  type AuthProvider,
  type Transaction,
} from "@travelkind/core";
import { createAuditLog, createUserRepository } from "@travelkind/db";

type Dependencies = Readonly<{ auth: AuthProvider; transaction: Transaction }>;

export function operatorUseCases({ auth, transaction }: Dependencies) {
  const dependencies = {
    auth,
    transaction,
    users: createUserRepository(),
    audit: createAuditLog(),
  };
  return {
    makeFirstAdmin: makeFirstAdmin(dependencies),
    resetSecondStep: resetSecondStep(dependencies),
  };
}
