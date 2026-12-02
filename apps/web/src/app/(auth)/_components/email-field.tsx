// The email address, as both account forms ask for it.
import { accountCopy } from "@/features/account/copy";
import { TextField } from "@/ui/form/text-field";

export function EmailField({ value, fault }: Readonly<{ value?: string; fault?: string }>) {
  return (
    <TextField
      name="email"
      type="email"
      required
      autoComplete="email"
      label={accountCopy.email.label}
      placeholder={accountCopy.email.example}
      defaultValue={value}
      fault={fault}
    />
  );
}
