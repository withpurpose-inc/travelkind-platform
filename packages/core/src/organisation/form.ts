// The form an organisation is described by (docs/03 §4).
import { currentForm, type Form } from "../content";

export const organisationForm = (): Form => currentForm("organisation_details");
