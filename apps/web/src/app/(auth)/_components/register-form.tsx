// Choosing a role and giving an address. What depends on the choice is switched
// by the style sheet, so that it follows the choice without scripts too.
"use client";

import { REGISTRATION_ROLES, type RegistrationRole } from "@travelkind/core";
import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { NOTHING_SENT } from "@/features/account/form-state";
import { createAccount } from "../actions";
import { EmailField } from "./email-field";
import { useFormFault } from "@/ui/form/fault";
import { ErrorMessage } from "./form-message";
import { NextStep } from "./next-step";
import { RoleChoice } from "./role-choice";
import { SubmitButton } from "./submit-button";

// Shown while its role is the one chosen. Written out whole, which the style
// sheet's builder needs. There an underscore stands for a space unless escaped.
const WHEN_CHOSEN: Readonly<Record<RegistrationRole, string>> = {
  volunteer: "hidden group-has-[input[value=volunteer]:checked]/register:block",
  host_member: String.raw`hidden group-has-[input[value=host\_member]:checked]/register:block`,
};

type Props = Readonly<{ chosen: RegistrationRole; next?: string }>;

export function RegisterForm({ chosen, next }: Props) {
  const [state, send] = useActionState(createAccount, NOTHING_SENT);
  const role = REGISTRATION_ROLES.find((each) => each === state.role) ?? chosen;
  const { roles } = accountCopy.register;
  const fault = useFormFault(state.error);
  return (
    <form action={send} className="group/register">
      {next !== undefined && <input type="hidden" name="next" value={next} />}
      <RoleChoice chosen={role} fault={fault.of("role")} />
      <EmailField value={state.email} fault={fault.of("email")} />
      <ErrorMessage id={fault.id} error={state.error} />
      <SubmitButton>
        {REGISTRATION_ROLES.map((each) => (
          <span key={each} className={WHEN_CHOSEN[each]}>
            {roles[each].submit}
          </span>
        ))}
      </SubmitButton>
      <NextStep>
        {REGISTRATION_ROLES.map((each) => (
          <p key={each} className={`text-caption ${WHEN_CHOSEN[each]}`}>
            {roles[each].next}
          </p>
        ))}
      </NextStep>
    </form>
  );
}
