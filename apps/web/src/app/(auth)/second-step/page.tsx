import type { Metadata } from "next";
import { accountCopy } from "@/features/account/copy";
import { SignInStages } from "@/features/account/stages";
import { routes } from "@/features/site/routes";
import { readPending } from "@/server/pending-sign-in";
import { currentVisitor } from "@/server/visitor";
import { ActionLink } from "@/ui/action-link";
import { SecondStepProof } from "../_components/second-step-proof";
import { SecondStepSetup } from "../_components/second-step-setup";
import { StepPanel } from "../_components/step-panel";

export const metadata: Metadata = { title: accountCopy.titles.secondStep };
// Made whole for each request: what it offers depends on who is asking, and it
// has to read without scripts (docs/02, ADR-01).
export const instant = false;

// What the page offers: setting the step up for an Admin who has none, entering
// it for a sign-in that waits for it, and otherwise nothing.
async function offer() {
  const visitor = await currentVisitor();
  if (visitor.status === "second-step-setup") {
    return <SecondStepSetup askName={!visitor.named} />;
  }
  if (visitor.status === "signed-out" && (await readPending())?.secondStep) {
    return (
      <>
        <SignInStages at="secondStep" />
        <SecondStepProof />
      </>
    );
  }
  return null;
}

export default async function SecondStep() {
  const { title, none } = accountCopy.secondStep;
  const offered = await offer();
  return (
    <StepPanel title={title} back={{ href: routes.signIn, label: accountCopy.code.back }}>
      {offered ?? (
        <>
          <p className="mb-6 text-small">{none}</p>
          <ActionLink href={routes.signIn}>{accountCopy.modes.signIn}</ActionLink>
        </>
      )}
    </StepPanel>
  );
}
