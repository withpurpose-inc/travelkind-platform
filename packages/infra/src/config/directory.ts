// Core's read-only views for Admin, wired to the app's own database.
import {
  notificationLog,
  organisationDirectory,
  type ShownForms,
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
  forms: ShownForms;
}>;

export function directoryUseCases({ transaction, forms: shown }: Dependencies) {
  return {
    organisations: organisationDirectory({
      transaction,
      organisations: createOrganisationRepository(),
      agreements: createAgreementRepository(),
      forms: createFormRepository(),
      shown,
    }),
    notifications: notificationLog({ transaction, notifications: createNotificationRepository() }),
  };
}
