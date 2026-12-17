// A box for a message sent with a decision, with what is wrong with it beneath.
import type { Problem } from "@travelkind/core";
import { FaultMessage } from "@/ui/form/fault";
import { formsCopy } from "./copy";
import { fieldId, FIELD_INPUTS } from "./inputs";

type Props = Readonly<{
  name: string;
  label: string;
  hint: string;
  // What was last typed or saved.
  value?: string;
  problem?: Problem | "required";
}>;

export function MessageBox({ name, label, hint, value, problem }: Props) {
  const problemId = `${fieldId(name)}-problem`;
  return (
    <>
      {FIELD_INPUTS.long_text({
        name,
        label,
        hint,
        value,
        fault: problem ? problemId : undefined,
        required: false,
      })}
      {problem && <FaultMessage id={problemId}>{formsCopy.problems[problem]}</FaultMessage>}
    </>
  );
}
