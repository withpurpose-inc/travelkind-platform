// Setting the fee: an amount, a currency, when it falls due, and from when.
"use client";

import { CURRENCIES, type FeeEntry, type FeeFinding } from "@travelkind/core";
import { useActionState, useId } from "react";
import { accountCopy } from "@/features/account/copy";
import { feesCopy } from "@/features/fees/copy";
import { NOTHING_SET } from "@/features/fees/states";
import { ChoiceGroup } from "@/ui/form/choice-group";
import { DoneMessage } from "@/ui/form/done";
import { FaultMessage } from "@/ui/form/fault";
import { SubmitButton } from "@/ui/form/submit-button";
import { TextField } from "@/ui/form/text-field";
import { setFee } from "../actions";

const { set, errors } = feesCopy.admin;

type Props = Readonly<{
  // What is asked now, which a new setting starts from.
  starting: FeeEntry;
}>;

export function FeeForm({ starting }: Props) {
  const [state, send] = useActionState(setFee, NOTHING_SET);
  const prefix = useId();
  const findings = state.findings ?? [];
  const faultOf = (key: FeeFinding["key"]) => findings.find((one) => one.key === key);
  // A message is named after its field, so that the field can point to it.
  const messageId = (key: FeeFinding["key"]) => (faultOf(key) ? `${prefix}-${key}` : undefined);
  const shown = state.entry ?? starting;
  const message = (key: FeeFinding["key"]) => {
    const found = faultOf(key);
    return found && (errors[key] as Readonly<Record<string, string>>)[found.problem];
  };
  const saved = state.saved;
  // A new form for each save, so that a field is what was saved and not what was typed.
  return (
    <form action={send} noValidate key={saved ? `${saved.shown}-${saved.from}` : "typing"}>
      <p className="mb-3 text-small">{set.body}</p>
      <p className="mb-6 text-small">{set.timing}</p>
      <TextField
        name="amount"
        label={set.amount}
        inputMode="decimal"
        autoComplete="off"
        defaultValue={shown.amount}
        fault={messageId("amount")}
      />
      <FaultMessage id={messageId("amount")}>{message("amount")}</FaultMessage>
      <ChoiceGroup
        id={`${prefix}-currency`}
        name="currency"
        label={set.currency}
        type="radio"
        choices={CURRENCIES.map((code) => ({ value: code, label: code }))}
        chosen={[shown.currency]}
        fault={messageId("currency")}
        aria-required
      />
      <FaultMessage id={messageId("currency")}>{message("currency")}</FaultMessage>
      <TextField
        name="days"
        label={set.days}
        inputMode="numeric"
        autoComplete="off"
        defaultValue={shown.days}
        fault={messageId("days")}
      />
      <FaultMessage id={messageId("days")}>{message("days")}</FaultMessage>
      <TextField
        name="effectiveFrom"
        type="date"
        label={set.from}
        hint={set.fromHint}
        defaultValue={shown.effectiveFrom}
        fault={messageId("effectiveFrom")}
      />
      <FaultMessage id={messageId("effectiveFrom")}>{message("effectiveFrom")}</FaultMessage>
      <DoneMessage>
        {saved && (saved.from ? set.scheduled(saved.shown, saved.from) : set.done(saved.shown))}
      </DoneMessage>
      <SubmitButton pendingLabel={accountCopy.sending}>{set.submit}</SubmitButton>
    </form>
  );
}
