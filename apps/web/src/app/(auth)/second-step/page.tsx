import type { Metadata } from "next";
import { accountCopy } from "@/features/account/copy";
import { routes } from "@/features/site/routes";
import { StepPanel } from "../_components/step-panel";

export const metadata: Metadata = { title: accountCopy.titles.secondStep };

export default function SecondStep() {
  const { title, body } = accountCopy.secondStep;
  return (
    <StepPanel title={title} back={{ href: routes.signIn, label: accountCopy.code.back }}>
      <p className="text-small">{body}</p>
    </StepPanel>
  );
}
