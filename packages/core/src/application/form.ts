// The form an application is described by (docs/03 §4).
import { currentForm, type Form } from "../content";

export const applicationForm = (): Form => currentForm("application");
