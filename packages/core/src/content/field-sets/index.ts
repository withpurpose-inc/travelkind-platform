// The forms the app has, each as it is now.
import { APPLICATION } from "./application";
import { ORGANISATION_DETAILS } from "./organisation-details";
import { PLACEMENT } from "./placement";

export const FORM_DEFINITIONS = {
  organisation_details: ORGANISATION_DETAILS,
  placement: PLACEMENT,
  application: APPLICATION,
} as const;
