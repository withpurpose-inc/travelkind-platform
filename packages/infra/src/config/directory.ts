// Core's read-only views for Admin, wired to the app's own database.
import { notificationLog, organisationDirectory, type Transaction } from "@travelkind/core";
import {
  createAgreementRepository,
  createFormRepository,
  createNotificationRepository,
  createOrganisationRepository,
} from "@travelkind/db";

export function directoryUseCases({ transaction }: Readonly<{ transaction: Transaction }>) {
  return {
    organisations: organisationDirectory({
      transaction,
      organisations: createOrganisationRepository(),
      agreements: createAgreementRepository(),
      forms: createFormRepository(),
    }),
    notifications: notificationLog({ transaction, notifications: createNotificationRepository() }),
  };
}
