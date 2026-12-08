// The form a placement is described by (docs/03 §4).
import { currentForm, type Form } from "../content";

export const placementForm = (): Form => currentForm("placement");
