// The Admin users page's Server Actions (Next.js). Keep their names: a form
// already open names the one it sends to (docs/02, ADR-09).
"use server";

import type { InviteState } from "@/features/invitations/form-state";
import { submitInvitation, submitWithdrawal } from "@/server/admin-users-forms";

export async function inviteAnAdmin(_: InviteState, form: FormData): Promise<InviteState> {
  return submitInvitation(form);
}

export async function withdrawAnInvitation(form: FormData): Promise<void> {
  return submitWithdrawal(form);
}
