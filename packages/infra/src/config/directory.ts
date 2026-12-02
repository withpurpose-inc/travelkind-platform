// Core's read-only views for Admin, wired to the app's own database.
import {
  manageWording,
  notificationLog,
  organisationDirectory,
  type Transaction,
} from "@travelkind/core";
import {
  createAgreementRepository,
  createFormRepository,
  createNotificationRepository,
  createOrganisationRepository,
} from "@travelkind/db";

type Dependencies = Readonly<{
  transaction: Transaction;
  wording: Pick<ReturnType<typeof manageWording>, "form">;
}>;

export function directoryUseCases({ transaction, wording }: Dependencies) {
  return {
    organisations: organisationDirectory({
      transaction,
      organisations: createOrganisationRepository(),
      agreements: createAgreementRepository(),
      forms: createFormRepository(),
      wording,
    }),
    notifications: notificationLog({ transaction, notifications: createNotificationRepository() }),
  };
}
