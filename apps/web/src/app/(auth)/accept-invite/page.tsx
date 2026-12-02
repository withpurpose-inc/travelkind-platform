import type { Metadata } from "next";
import { accountCopy } from "@/features/account/copy";
import { invitationsCopy } from "@/features/invitations/copy";
import { routes } from "@/features/site/routes";
import { ActionLink } from "@/ui/action-link";
import { StepPanel } from "../_components/step-panel";

const { accept } = invitationsCopy;

export const metadata: Metadata = { title: accept.title };

// What the email an Admin is invited by opens: nothing is taken up here. The
// invitation is for an address, and signing in with it takes it up.
export default function AcceptInvite() {
  return (
    <StepPanel title={accept.title} back={{ href: routes.home, label: accountCopy.context.back }}>
      <p className="mb-4 text-small">{accept.body}</p>
      <p className="mb-6 text-note">{accept.expired}</p>
      <ActionLink href={routes.signIn}>{accept.next}</ActionLink>
    </StepPanel>
  );
}
