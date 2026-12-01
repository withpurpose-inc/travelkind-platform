// What an organisation can be, and what moves it (docs/03 §1).
import { findingsFor, type Answers, type Form } from "../content";

export const ORGANISATION_STATUSES = ["draft", "ready_to_sign", "active"] as const;

export type OrganisationStatus = (typeof ORGANISATION_STATUSES)[number];

// The status an organisation has with these answers. Until it signs, that
// follows from whether the form is complete enough to sign. Once active it stays
// active, whatever the form comes to require.
export function statusFor(
  form: Form,
  answers: Answers,
  status: OrganisationStatus = "draft",
): OrganisationStatus {
  if (status === "active") return status;
  return findingsFor(form, answers, "signing").length === 0 ? "ready_to_sign" : "draft";
}
