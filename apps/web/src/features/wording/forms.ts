// The forms whose wording Admin changes, each with the page that changes it.
import type { FormKey } from "@travelkind/core";
import { routes } from "@/features/site/routes";

export const WORDING_FORMS = {
  organisation_details: { page: routes.adminFormWording },
  placement: { page: routes.adminPlacementWording },
} as const satisfies Partial<Record<FormKey, Readonly<{ page: string }>>>;

export type WordingFormKey = keyof typeof WORDING_FORMS;
