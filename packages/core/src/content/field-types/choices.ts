// Fields answered by choosing from what the field offers.
import { splitEntry } from "./entries";
import type { Choice, FieldTypeRules } from "./rules";

const offered = (choices: ReadonlyArray<Choice>, key: string) =>
  choices.some((choice) => choice.key === key && !choice.retired);

export const oneChoice: FieldTypeRules = {
  // More than one value stays as it came, and is then no choice.
  read: (entry) => entry?.trim() || undefined,
  problem(answer, choices = []) {
    if (typeof answer !== "string") return "wrong_kind";
    return offered(choices, answer) ? undefined : "not_a_choice";
  },
};

export const severalChoices: FieldTypeRules = {
  read(entry) {
    const chosen = [...new Set(splitEntry(entry))];
    return chosen.length > 0 ? chosen : undefined;
  },
  problem(answer, choices = []) {
    if (!Array.isArray(answer)) return "wrong_kind";
    return answer.every((key) => offered(choices, key)) ? undefined : "not_a_choice";
  },
};
