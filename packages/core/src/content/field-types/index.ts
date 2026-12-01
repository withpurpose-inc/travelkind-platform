// The types a form field can be of.
import { emailAddress, webAddress } from "./addresses";
import type { FieldType, FieldTypeRules } from "./rules";
import { longText, shortText } from "./text";
import { tickBox } from "./tick-box";

export const FIELD_TYPE_RULES: Readonly<Record<FieldType, FieldTypeRules>> = {
  short_text: shortText,
  long_text: longText,
  email_address: emailAddress,
  web_address: webAddress,
  tick_box: tickBox,
};

export {
  FIELD_TYPES,
  type Answer,
  type FieldType,
  type FieldTypeRules,
  type Problem,
} from "./rules";
