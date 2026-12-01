// A box to tick. It is blank until ticked.
import type { FieldTypeRules } from "./rules";

export const tickBox: FieldTypeRules = {
  // A ticked box sends a value, whatever it says.
  read: (entry) => (entry ? true : undefined),
  problem: (answer) => (answer === true ? undefined : "wrong_kind"),
};
