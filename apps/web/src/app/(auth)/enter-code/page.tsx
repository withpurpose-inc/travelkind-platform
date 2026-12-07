import type { Metadata } from "next";
import { accountCopy } from "@/features/account/copy";
import { SignInStages } from "@/features/account/stages";
import { routes } from "@/features/site/routes";
import { pendingAddress } from "@/server/pending-sign-in";
import { ActionLink } from "@/ui/action-link";
import { PageLink } from "@/ui/page-link";
import { CodeForm } from "../_components/code-form";
import { StepPanel } from "../_components/step-panel";

export const metadata: Metadata = { title: accountCopy.titles.enterCode };
// Made whole for each request: it names the address, and has to read without
// scripts (docs/02, ADR-01).
export const instant = false;

export default async function EnterCode() {
  const email = await pendingAddress();
  const { title, back, sentTo, noCode, register, none } = accountCopy.code;
  const way = { href: routes.signIn, label: back };
  // Nobody asked for a code from this browser, or too long ago. Said rather than
  // redirected: a redirect from here would need scripts (docs/02, ADR-01).
  if (email === undefined) {
    return (
      <StepPanel title={title} back={way}>
        <p className="mb-6 text-small">{none}</p>
        <ActionLink href={routes.signIn}>{accountCopy.modes.signIn}</ActionLink>
      </StepPanel>
    );
  }
  return (
    <StepPanel title={title} back={way}>
      <SignInStages at="code" />
      <p className="mb-6 text-small">{sentTo(email)}</p>
      <CodeForm />
      <p className="mt-5 border-t border-line pt-4 text-note">
        {noCode}{" "}
        <PageLink href={routes.signUp} className="tap-target text-link underline">
          {register}
        </PageLink>
      </p>
    </StepPanel>
  );
}
