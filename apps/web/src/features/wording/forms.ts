// The forms whose wording Admin changes, each with the page that changes it and
// who types its answers (a label shows to more people than a question does).
import type { FormKey } from "@travelkind/core";
import { routes } from "@/features/site/routes";

// Who types the answers to a form.
export type Typist = "host" | "volunteer";

export const WORDING_FORMS = {
  organisation_details: { page: routes.adminFormWording, enteredBy: "host" },
  placement: { page: routes.adminPlacementWording, enteredBy: "host" },
  application: { page: routes.adminApplicationWording, enteredBy: "volunteer" },
} as const satisfies Record<FormKey, Readonly<{ page: string; enteredBy: Typist }>>;

export type WordingFormKey = keyof typeof WORDING_FORMS;
