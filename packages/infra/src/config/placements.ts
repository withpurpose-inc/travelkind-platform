// Core's use cases for placements, wired to the app's own database.
import {
  developPlacements,
  readPlacements,
  reviewPlacements,
  type Transaction,
} from "@travelkind/core";
import {
  createAuditLog,
  createOrganisationRepository,
  createPlacementRepository,
} from "@travelkind/db";

export function placementUseCases({ transaction }: Readonly<{ transaction: Transaction }>) {
  const placements = createPlacementRepository();
  const organisations = createOrganisationRepository();
  const audit = createAuditLog();
  return {
    ...developPlacements({ transaction, placements, organisations, audit }),
    ...readPlacements({ transaction, placements, organisations }),
    review: reviewPlacements({ transaction, placements, audit }),
  };
}
