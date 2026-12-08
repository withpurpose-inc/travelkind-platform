// The types a form field can be of.
import { emailAddress, webAddress } from "./addresses";
import { oneChoice, severalChoices } from "./choices";
import type { FieldType, FieldTypeRules } from "./rules";
import { longText, shortText } from "./text";
import { tickBox } from "./tick-box";

export const FIELD_TYPE_RULES: Readonly<Record<FieldType, FieldTypeRules>> = {
  short_text: shortText,
  long_text: longText,
  email_address: emailAddress,
  web_address: webAddress,
  tick_box: tickBox,
  choice: oneChoice,
  multi_choice: severalChoices,
};

export { joinEntries, splitEntry } from "./entries";
export {
  FIELD_TYPES,
  type Answer,
  type Choice,
  type FieldType,
  type FieldTypeRules,
  type Problem,
} from "./rules";
