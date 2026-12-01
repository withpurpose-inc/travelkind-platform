// At every release, whether each organisation that has not signed is ready to,
// under the form as it now is: a type's checks can change without the form
// changing (docs/03 §4).
import { SYSTEM_ACTOR, type AuditLog } from "../audit";
import type { Form } from "../content";
import type { Role } from "../identity";
import type { TransactionContext } from "../ports";
import { organisationForm } from "./form";
import { recordStatus } from "./history";
import type { OrganisationRepository } from "./repository";
import { statusFor } from "./state";

type Dependencies = Readonly<{
  organisations: OrganisationRepository;
  audit: AuditLog<Role>;
}>;

// Takes the forms being released, and answers with how many organisations
// changed status. Part of the release's own transaction.
export async function recomputeStatuses(
  { organisations, audit }: Dependencies,
  context: TransactionContext,
  forms: ReadonlyArray<Form>,
): Promise<number> {
  const { key } = organisationForm();
  const form = forms.find((each) => each.key === key);
  if (!form) return 0;
  let changed = 0;
  for (const found of await organisations.lockUnsigned(context)) {
    const status = statusFor(form, found.details, found.status);
    if (status === found.status) continue;
    const { details, detailsFormVersion } = found;
    const values = { status, details, detailsFormVersion };
    const organisation = await organisations.save(context, found, values);
    const by = { actorRole: SYSTEM_ACTOR } as const;
    await recordStatus(audit, context, { by, organisation, from: found.status });
    changed += 1;
  }
  return changed;
}
