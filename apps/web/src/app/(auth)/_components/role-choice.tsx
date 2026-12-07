// What the person is here to do.
import { REGISTRATION_ROLES, type RegistrationRole } from "@travelkind/core";
import { accountCopy } from "@/features/account/copy";
import { faulty } from "@/ui/form/fault";

type Props = Readonly<{ chosen: RegistrationRole; fault?: string }>;

export function RoleChoice({ chosen, fault }: Props) {
  const { roleLegend, roles } = accountCopy.register;
  return (
    <fieldset className="mb-6 min-w-0" {...faulty(fault)}>
      <legend className="mb-3 text-note font-semibold">{roleLegend}</legend>
      {REGISTRATION_ROLES.map((role) => (
        <label
          key={role}
          className="mb-2.5 flex cursor-pointer items-start gap-3 rounded-control border border-field p-3.5 hover:bg-sunken has-checked:border-link has-checked:bg-accent motion-safe:transition-colors"
        >
          <input
            type="radio"
            name="role"
            value={role}
            defaultChecked={role === chosen}
            className="mt-0.75 size-4.5 shrink-0 accent-link"
          />
          <span className="min-w-0">
            <strong className="block text-note font-semibold">{roles[role].name}</strong>
            <span className="mt-1 block text-caption text-body">{roles[role].about}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
